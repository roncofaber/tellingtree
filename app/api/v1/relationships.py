import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.v1.deps import pagination_params
from app.core.auth import get_current_user
from app.core.date_precision import reset_changed_dates
from app.core.errors import BadRequestError, NotFoundError
from app.core.relationship_types import RELATIONSHIP_TYPES, get_inverse
from app.db.session import get_db
from app.models.person import Person
from app.models.relationship import Relationship
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.relationship import (
    RelationshipCreate,
    RelationshipResponse,
    RelationshipUpdate,
    ends_before_start,
)
from app.services.permission import check_tree_access

router = APIRouter(prefix="/trees/{tree_id}/relationships", tags=["relationships"])

relationship_types_router = APIRouter(tags=["relationships"])


@relationship_types_router.get("/relationship-types")
def list_relationship_types() -> list[dict]:
    return [
        {"key": key, "label": info["label"], "inverse": info["inverse"]}
        for key, info in RELATIONSHIP_TYPES.items()
    ]


def _validate_persons_in_tree(
    db: Session, tree_id: uuid.UUID, person_a_id: uuid.UUID, person_b_id: uuid.UUID
):
    if person_a_id == person_b_id:
        raise BadRequestError(
            "Cannot create a relationship between a person and themselves"
        )
    for pid in (person_a_id, person_b_id):
        p = (
            db.query(Person)
            .filter(
                Person.id == pid, Person.tree_id == tree_id, Person.deleted_at.is_(None)
            )
            .first()
        )
        if p is None:
            raise NotFoundError(f"Person {pid} not found in this tree")


_CONFLICT_PAIRS = {
    frozenset({"parent", "spouse"}),
    frozenset({"parent", "partner"}),
    frozenset({"child", "spouse"}),
    frozenset({"child", "partner"}),
}


def _check_conflicts(
    db: Session,
    tree_id: uuid.UUID,
    a_id: uuid.UUID,
    b_id: uuid.UUID,
    relationship_type: str,
    exclude_ids: tuple[uuid.UUID, ...] = (),
) -> None:
    pair = db.query(Relationship.relationship_type).filter(
        Relationship.tree_id == tree_id,
        Relationship.id.notin_(exclude_ids),
        or_(
            (Relationship.person_a_id == a_id) & (Relationship.person_b_id == b_id),
            (Relationship.person_a_id == b_id) & (Relationship.person_b_id == a_id),
        ),
    )
    for (existing_type,) in pair:
        if frozenset({existing_type, relationship_type}) in _CONFLICT_PAIRS:
            raise BadRequestError(
                f"Cannot create '{relationship_type}' relationship: "
                f"these persons already have a '{existing_type}' relationship"
            )

    if relationship_type not in ("parent", "child"):
        return
    parent_id, child_id = (
        (a_id, b_id) if relationship_type == "parent" else (b_id, a_id)
    )

    parents_of: dict[uuid.UUID, set[uuid.UUID]] = {}
    lineage = db.query(
        Relationship.person_a_id,
        Relationship.person_b_id,
        Relationship.relationship_type,
    ).filter(
        Relationship.tree_id == tree_id,
        Relationship.id.notin_(exclude_ids),
        Relationship.relationship_type.in_(("parent", "child")),
    )
    for x, y, rel_type in lineage:
        parent, child = (x, y) if rel_type == "parent" else (y, x)
        parents_of.setdefault(child, set()).add(parent)

    seen: set[uuid.UUID] = set()
    stack = [parent_id]
    while stack:
        current = stack.pop()
        if current == child_id:
            raise BadRequestError("A person cannot be their own ancestor")
        if current not in seen:
            seen.add(current)
            stack.extend(parents_of.get(current, ()))


def _find_inverse(db: Session, rel: Relationship) -> Relationship | None:
    inverse_type = get_inverse(rel.relationship_type)
    if inverse_type is None:
        return None
    return (
        db.query(Relationship)
        .filter(
            Relationship.tree_id == rel.tree_id,
            Relationship.person_a_id == rel.person_b_id,
            Relationship.person_b_id == rel.person_a_id,
            Relationship.relationship_type == inverse_type,
        )
        .first()
    )


@router.get("", response_model=PaginatedResponse[RelationshipResponse])
def list_relationships(
    tree_id: uuid.UUID,
    pagination: dict = Depends(pagination_params),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "viewer")
    query = db.query(Relationship).filter(Relationship.tree_id == tree_id)
    total = query.count()
    items = (
        query.order_by(Relationship.created_at, Relationship.id)
        .offset(pagination["skip"])
        .limit(pagination["limit"])
        .all()
    )
    return PaginatedResponse(
        items=items, total=total, skip=pagination["skip"], limit=pagination["limit"]
    )


@router.post("", response_model=RelationshipResponse, status_code=201)
def create_relationship(
    tree_id: uuid.UUID,
    data: RelationshipCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    _validate_persons_in_tree(db, tree_id, data.person_a_id, data.person_b_id)

    _check_conflicts(
        db, tree_id, data.person_a_id, data.person_b_id, data.relationship_type
    )

    rel = Relationship(tree_id=tree_id, **data.model_dump())
    db.add(rel)

    inverse_type = get_inverse(data.relationship_type)
    if inverse_type:
        inverse = Relationship(
            tree_id=tree_id,
            person_a_id=data.person_b_id,
            person_b_id=data.person_a_id,
            relationship_type=inverse_type,
            start_date=data.start_date,
            start_date_precision=data.start_date_precision,
            end_date=data.end_date,
            end_date_precision=data.end_date_precision,
            notes=data.notes,
        )
        db.add(inverse)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise BadRequestError("This relationship already exists.")
    db.refresh(rel)

    return rel


@router.get("/{relationship_id}", response_model=RelationshipResponse)
def get_relationship(
    tree_id: uuid.UUID,
    relationship_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "viewer")
    rel = (
        db.query(Relationship)
        .filter(Relationship.id == relationship_id, Relationship.tree_id == tree_id)
        .first()
    )
    if rel is None:
        raise NotFoundError("Relationship not found")
    return rel


@router.put("/{relationship_id}", response_model=RelationshipResponse)
def update_relationship(
    tree_id: uuid.UUID,
    relationship_id: uuid.UUID,
    data: RelationshipUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    rel = (
        db.query(Relationship)
        .filter(Relationship.id == relationship_id, Relationship.tree_id == tree_id)
        .first()
    )
    if rel is None:
        raise NotFoundError("Relationship not found")

    update_data = data.model_dump(exclude_unset=True)
    inverse = _find_inverse(db, rel)
    new_type = update_data.get("relationship_type", rel.relationship_type)
    if new_type != rel.relationship_type:
        exclude_ids = (rel.id, inverse.id) if inverse else (rel.id,)
        _check_conflicts(
            db, tree_id, rel.person_a_id, rel.person_b_id, new_type, exclude_ids
        )

    reset_changed_dates(rel, update_data, ("start_date", "end_date"))
    for key, value in update_data.items():
        setattr(rel, key, value)
    if ends_before_start(rel):
        raise BadRequestError("End date cannot be before start date")

    inverse_type = get_inverse(new_type)
    if inverse_type is None:
        if inverse:
            db.delete(inverse)
    else:
        if inverse is None:
            inverse = Relationship(
                tree_id=tree_id,
                person_a_id=rel.person_b_id,
                person_b_id=rel.person_a_id,
            )
            db.add(inverse)
        inverse.relationship_type = inverse_type
        inverse.start_date = rel.start_date
        inverse.start_date_precision = rel.start_date_precision
        inverse.end_date = rel.end_date
        inverse.end_date_precision = rel.end_date_precision
        inverse.notes = rel.notes

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise BadRequestError("This relationship already exists.")
    db.refresh(rel)
    return rel


@router.delete("/{relationship_id}", status_code=204)
def delete_relationship(
    tree_id: uuid.UUID,
    relationship_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    rel = (
        db.query(Relationship)
        .filter(Relationship.id == relationship_id, Relationship.tree_id == tree_id)
        .first()
    )
    if rel is None:
        raise NotFoundError("Relationship not found")

    inverse = _find_inverse(db, rel)
    if inverse:
        db.delete(inverse)

    db.delete(rel)
    db.commit()


# Per-person relationships endpoint
person_relationships_router = APIRouter(
    prefix="/trees/{tree_id}/persons/{person_id}/relationships",
    tags=["relationships"],
)


@person_relationships_router.get("", response_model=list[RelationshipResponse])
def get_person_relationships(
    tree_id: uuid.UUID,
    person_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "viewer")
    person = (
        db.query(Person)
        .filter(Person.id == person_id, Person.tree_id == tree_id)
        .first()
    )
    if person is None:
        raise NotFoundError("Person not found")

    rels = (
        db.query(Relationship)
        .filter(
            Relationship.tree_id == tree_id,
            or_(
                Relationship.person_a_id == person_id,
                Relationship.person_b_id == person_id,
            ),
        )
        .all()
    )
    return rels
