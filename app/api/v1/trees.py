import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api.v1.deps import pagination_params
from app.core.auth import get_current_user
from app.core.errors import BadRequestError, ForbiddenError, NotFoundError
from app.db.session import get_db
from app.models.person import Person
from app.models.story import Story
from app.models.tree import Tree, TreeMember
from app.models.user import User
from app.schemas.common import PaginatedResponse, ResponseModel
from app.schemas.tree import (
    TreeCreate,
    TreeMemberCreate,
    TreeMemberResponse,
    TreeMemberUpdate,
    TreeResponse,
    TreeTransfer,
    TreeUpdate,
)
from app.services.permission import check_tree_access, get_tree_roles, resolve_tree_id

router = APIRouter(prefix="/trees", tags=["trees"])


def _with_role(db: Session, trees: list[Tree], user: User) -> list[Tree]:
    roles = get_tree_roles(db, user.id, trees)
    for tree in trees:
        tree.role = roles[tree.id]
    return trees


@router.get("", response_model=PaginatedResponse[TreeResponse])
def list_trees(
    pagination: dict = Depends(pagination_params),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Tree).filter(
        or_(
            Tree.owner_id == current_user.id,
            Tree.id.in_(
                db.query(TreeMember.tree_id).filter(
                    TreeMember.user_id == current_user.id
                )
            ),
        )
    )
    total = query.count()
    items = (
        query.order_by(Tree.created_at, Tree.id)
        .offset(pagination["skip"])
        .limit(pagination["limit"])
        .all()
    )
    return PaginatedResponse(
        items=_with_role(db, items, current_user),
        total=total,
        skip=pagination["skip"],
        limit=pagination["limit"],
    )


@router.post("", response_model=TreeResponse, status_code=201)
def create_tree(
    data: TreeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.services.permission import make_unique_slug

    slug = make_unique_slug(db, data.name)
    tree = Tree(owner_id=current_user.id, slug=slug, **data.model_dump())
    db.add(tree)
    db.flush()
    db.add(TreeMember(tree_id=tree.id, user_id=current_user.id, role="owner"))
    db.commit()
    db.refresh(tree)
    return _with_role(db, [tree], current_user)[0]


@router.get("/{tree_id}", response_model=TreeResponse)
def get_tree(
    tree_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resolved_id = resolve_tree_id(db, tree_id)
    tree = check_tree_access(db, resolved_id, current_user.id, "viewer")
    return _with_role(db, [tree], current_user)[0]


@router.put("/{tree_id}", response_model=TreeResponse)
def update_tree(
    tree_id: uuid.UUID,
    data: TreeUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.services.permission import make_unique_slug

    tree = check_tree_access(db, tree_id, current_user.id, "admin")
    update_data = data.model_dump(exclude_unset=True)

    explicit_slug = update_data.pop("slug", None)
    renamed = "name" in update_data and update_data["name"] != tree.name
    for key, value in update_data.items():
        setattr(tree, key, value)

    if explicit_slug is not None:
        existing = (
            db.query(Tree.id)
            .filter(Tree.slug == explicit_slug, Tree.id != tree.id)
            .first()
        )
        if existing is not None:
            raise BadRequestError("This URL slug is already taken by another tree")
        tree.slug = explicit_slug
    elif renamed:
        tree.slug = make_unique_slug(db, tree.name, exclude_id=tree.id)

    db.commit()
    db.refresh(tree)
    return _with_role(db, [tree], current_user)[0]


@router.delete("/{tree_id}", status_code=204)
def delete_tree(
    tree_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tree = check_tree_access(db, tree_id, current_user.id, "admin")
    if tree.owner_id != current_user.id:
        raise ForbiddenError("Only the owner can delete a tree")
    db.delete(tree)
    db.commit()


@router.put("/{tree_id}/transfer", response_model=TreeResponse)
def transfer_tree(
    tree_id: uuid.UUID,
    data: TreeTransfer,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tree = check_tree_access(db, tree_id, current_user.id, "admin")
    if tree.owner_id != current_user.id:
        raise ForbiddenError("Only the owner can transfer a tree")

    if data.new_owner_id == current_user.id:
        raise BadRequestError("Cannot transfer to yourself")

    member = (
        db.query(TreeMember)
        .filter(TreeMember.tree_id == tree_id, TreeMember.user_id == data.new_owner_id)
        .first()
    )
    if member is None:
        raise BadRequestError("New owner must be a member of the tree")

    previous = (
        db.query(TreeMember)
        .filter(TreeMember.tree_id == tree_id, TreeMember.user_id == current_user.id)
        .first()
    )
    if previous is None:
        db.add(TreeMember(tree_id=tree_id, user_id=current_user.id, role="admin"))
    else:
        previous.role = "admin"
    member.role = "owner"
    tree.owner_id = data.new_owner_id
    db.commit()
    db.refresh(tree)
    return _with_role(db, [tree], current_user)[0]


# --- Tree Members ---


@router.get("/{tree_id}/members", response_model=list[TreeMemberResponse])
def list_members(
    tree_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "viewer")
    members = db.query(TreeMember).filter(TreeMember.tree_id == tree_id).all()
    result = []
    for m in members:
        resp = TreeMemberResponse.model_validate(m)
        resp.username = m.user.username
        resp.has_avatar = m.user.avatar_path is not None
        result.append(resp)
    return result


@router.post("/{tree_id}/members", response_model=TreeMemberResponse, status_code=201)
def add_member(
    tree_id: uuid.UUID,
    data: TreeMemberCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "admin")

    user = db.query(User).filter(User.username == data.username).first()
    if user is None:
        raise NotFoundError("User not found")

    existing = (
        db.query(TreeMember)
        .filter(TreeMember.tree_id == tree_id, TreeMember.user_id == user.id)
        .first()
    )
    if existing:
        raise ForbiddenError("User is already a member")

    member = TreeMember(tree_id=tree_id, user_id=user.id, role=data.role)
    db.add(member)
    db.commit()
    db.refresh(member)
    resp = TreeMemberResponse.model_validate(member)
    resp.username = user.username
    resp.has_avatar = user.avatar_path is not None
    return resp


@router.put("/{tree_id}/members/{user_id}", response_model=TreeMemberResponse)
def update_member(
    tree_id: uuid.UUID,
    user_id: uuid.UUID,
    data: TreeMemberUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tree = check_tree_access(db, tree_id, current_user.id, "admin")
    if user_id == tree.owner_id:
        raise ForbiddenError("Cannot change the role of the tree owner")

    member = (
        db.query(TreeMember)
        .filter(TreeMember.tree_id == tree_id, TreeMember.user_id == user_id)
        .first()
    )
    if member is None:
        raise NotFoundError("Member not found")

    member.role = data.role
    db.commit()
    db.refresh(member)
    resp = TreeMemberResponse.model_validate(member)
    resp.username = member.user.username
    resp.has_avatar = member.user.avatar_path is not None
    return resp


@router.delete("/{tree_id}/members/{user_id}", status_code=204)
def remove_member(
    tree_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tree = check_tree_access(db, tree_id, current_user.id, "admin")
    if user_id == tree.owner_id:
        raise ForbiddenError("Cannot remove the tree owner")

    member = (
        db.query(TreeMember)
        .filter(TreeMember.tree_id == tree_id, TreeMember.user_id == user_id)
        .first()
    )
    if member is None:
        raise NotFoundError("Member not found")

    db.delete(member)
    db.commit()


# --- Search ---


class SearchResult(ResponseModel):
    type: Literal["person", "story"]
    id: uuid.UUID
    label: str
    detail: str | None = None


@router.get("/{tree_id}/search", response_model=list[SearchResult])
def search_tree(
    tree_id: str,
    q: str = Query(..., min_length=2),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resolved_id = resolve_tree_id(db, tree_id)
    check_tree_access(db, resolved_id, current_user.id, "viewer")
    pattern = f"%{q}%"
    results: list[SearchResult] = []

    persons = (
        db.query(Person)
        .filter(
            Person.tree_id == resolved_id,
            Person.deleted_at.is_(None),
            or_(
                func.concat(
                    func.coalesce(Person.given_name, ""),
                    " ",
                    func.coalesce(Person.family_name, ""),
                ).ilike(pattern),
                Person.nickname.ilike(pattern),
            ),
        )
        .limit(5)
        .all()
    )
    for p in persons:
        name = f"{p.given_name or ''} {p.family_name or ''}".strip() or "Unnamed"
        year = str(p.birth_date.year) if p.birth_date else None
        results.append(
            SearchResult(
                type="person",
                id=p.id,
                label=name,
                detail=f"b. {year}" if year else None,
            )
        )

    stories = (
        db.query(Story)
        .filter(
            Story.tree_id == resolved_id,
            Story.deleted_at.is_(None),
            or_(
                Story.title.ilike(pattern),
                Story.event_location.ilike(pattern),
            ),
        )
        .limit(5)
        .all()
    )
    for s in stories:
        results.append(
            SearchResult(type="story", id=s.id, label=s.title, detail=s.event_location)
        )

    return results
