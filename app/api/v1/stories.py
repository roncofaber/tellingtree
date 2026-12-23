import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, selectinload

from app.api.v1.deps import pagination_params
from app.core.auth import get_current_user
from app.core.errors import BadRequestError, NotFoundError
from app.db.session import get_db
from app.models.person import Person
from app.models.story import Story, StoryPerson, StoryTag
from app.models.tag import Tag
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.story import StoryCreate, StoryResponse, StoryUpdate
from app.services.notifications import notify_tree_members
from app.services.permission import check_tree_access
from app.services.storage import (
    delete_story_content,
    read_story_content,
    save_story_content,
)

router = APIRouter(prefix="/trees/{tree_id}/stories", tags=["stories"])

_UNSET = object()


def _story_to_response(story: Story, load_content: bool = True) -> StoryResponse:
    content = (
        read_story_content(story.content_path)
        if (load_content and story.content_path)
        else None
    )
    return StoryResponse(
        id=story.id,
        tree_id=story.tree_id,
        title=story.title,
        content=content,
        event_date=story.event_date,
        event_end_date=story.event_end_date,
        event_location=story.event_location,
        author_id=story.author_id,
        deleted_at=story.deleted_at,
        created_at=story.created_at,
        updated_at=story.updated_at,
        person_ids=[link.person_id for link in story.person_links],
        tag_ids=[link.tag_id for link in story.tag_links],
    )


@router.get("", response_model=PaginatedResponse[StoryResponse])
def list_stories(
    tree_id: uuid.UUID,
    person_id: uuid.UUID | None = Query(None),
    tag_id: uuid.UUID | None = Query(None),
    pagination: dict = Depends(pagination_params),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "viewer")
    query = db.query(Story).filter(Story.tree_id == tree_id, Story.deleted_at.is_(None))

    if person_id:
        query = query.join(StoryPerson).filter(StoryPerson.person_id == person_id)
    if tag_id:
        query = query.join(StoryTag).filter(StoryTag.tag_id == tag_id)

    total = query.count()
    items = (
        query.options(
            selectinload(Story.person_links),
            selectinload(Story.tag_links),
        )
        .order_by(Story.created_at.desc())
        .offset(pagination["skip"])
        .limit(pagination["limit"])
        .all()
    )
    return PaginatedResponse(
        items=[_story_to_response(s, load_content=False) for s in items],
        total=total,
        skip=pagination["skip"],
        limit=pagination["limit"],
    )


@router.post("", response_model=StoryResponse, status_code=201)
def create_story(
    tree_id: uuid.UUID,
    data: StoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")

    story = Story(
        tree_id=tree_id,
        author_id=current_user.id,
        title=data.title,
        event_date=data.event_date,
        event_end_date=data.event_end_date,
        event_location=data.event_location,
    )
    db.add(story)
    db.flush()  # Populate story.id before writing file and linking relations

    for pid in data.person_ids:
        person = (
            db.query(Person)
            .filter(
                Person.id == pid, Person.tree_id == tree_id, Person.deleted_at.is_(None)
            )
            .first()
        )
        if person is None:
            raise BadRequestError(f"Person {pid} not found in this tree")
        db.add(StoryPerson(story_id=story.id, person_id=pid))

    for tid in data.tag_ids:
        tag = db.query(Tag).filter(Tag.id == tid, Tag.tree_id == tree_id).first()
        if tag is None:
            raise BadRequestError(f"Tag {tid} not found in this tree")
        db.add(StoryTag(story_id=story.id, tag_id=tid))

    notify_tree_members(
        db,
        tree_id,
        current_user.id,
        "story_created",
        "story",
        story.id,
        f'{current_user.username} wrote "{data.title}"',
    )

    if data.content:
        story.content_path = save_story_content(tree_id, story.id, data.content)

    db.commit()
    db.refresh(story)
    return _story_to_response(story)


@router.get("/{story_id}", response_model=StoryResponse)
def get_story(
    tree_id: uuid.UUID,
    story_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "viewer")
    story = (
        db.query(Story)
        .options(
            selectinload(Story.person_links),
            selectinload(Story.tag_links),
        )
        .filter(
            Story.id == story_id, Story.tree_id == tree_id, Story.deleted_at.is_(None)
        )
        .first()
    )
    if story is None:
        raise NotFoundError("Story not found")
    return _story_to_response(story, load_content=True)


@router.put("/{story_id}", response_model=StoryResponse)
def update_story(
    tree_id: uuid.UUID,
    story_id: uuid.UUID,
    data: StoryUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    story = (
        db.query(Story)
        .options(
            selectinload(Story.person_links),
            selectinload(Story.tag_links),
        )
        .filter(
            Story.id == story_id, Story.tree_id == tree_id, Story.deleted_at.is_(None)
        )
        .first()
    )
    if story is None:
        raise NotFoundError("Story not found")

    update_data = data.model_dump(exclude_unset=True)
    person_ids = update_data.pop("person_ids", None)
    content = update_data.pop("content", _UNSET)

    for key, value in update_data.items():
        setattr(story, key, value)

    if person_ids is not None:
        current_ids = {sp.person_id for sp in story.person_links}
        wanted_ids = set(person_ids)
        for pid in wanted_ids - current_ids:
            person = (
                db.query(Person)
                .filter(
                    Person.id == pid,
                    Person.tree_id == tree_id,
                    Person.deleted_at.is_(None),
                )
                .first()
            )
            if person is None:
                raise BadRequestError(f"Person {pid} not found in this tree")
            db.add(StoryPerson(story_id=story.id, person_id=pid))
        for sp in story.person_links:
            if sp.person_id not in wanted_ids:
                db.delete(sp)

    if content is not _UNSET:
        if content:
            story.content_path = save_story_content(tree_id, story.id, content)
        else:
            if story.content_path:
                delete_story_content(story.content_path)
            story.content_path = None

    db.commit()
    db.refresh(story)
    return _story_to_response(story)


@router.delete("/{story_id}", status_code=204)
def delete_story(
    tree_id: uuid.UUID,
    story_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    story = (
        db.query(Story)
        .filter(
            Story.id == story_id, Story.tree_id == tree_id, Story.deleted_at.is_(None)
        )
        .first()
    )
    if story is None:
        raise NotFoundError("Story not found")
    story.deleted_at = datetime.now(UTC)
    db.commit()


# --- Story-Person linking ---


@router.post("/{story_id}/persons/{person_id}", status_code=204)
def link_person_to_story(
    tree_id: uuid.UUID,
    story_id: uuid.UUID,
    person_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    story = (
        db.query(Story).filter(Story.id == story_id, Story.tree_id == tree_id).first()
    )
    if story is None:
        raise NotFoundError("Story not found")
    person = (
        db.query(Person)
        .filter(
            Person.id == person_id,
            Person.tree_id == tree_id,
            Person.deleted_at.is_(None),
        )
        .first()
    )
    if person is None:
        raise NotFoundError("Person not found")

    existing = (
        db.query(StoryPerson)
        .filter(StoryPerson.story_id == story_id, StoryPerson.person_id == person_id)
        .first()
    )
    if not existing:
        db.add(StoryPerson(story_id=story_id, person_id=person_id))
        db.commit()


@router.delete("/{story_id}/persons/{person_id}", status_code=204)
def unlink_person_from_story(
    tree_id: uuid.UUID,
    story_id: uuid.UUID,
    person_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    link = (
        db.query(StoryPerson)
        .join(Story)
        .filter(
            Story.tree_id == tree_id,
            StoryPerson.story_id == story_id,
            StoryPerson.person_id == person_id,
        )
        .first()
    )
    if link is None:
        raise NotFoundError("Link not found")
    db.delete(link)
    db.commit()


# --- Story-Tag linking ---


@router.post("/{story_id}/tags/{tag_id}", status_code=204)
def tag_story(
    tree_id: uuid.UUID,
    story_id: uuid.UUID,
    tag_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    story = (
        db.query(Story).filter(Story.id == story_id, Story.tree_id == tree_id).first()
    )
    if story is None:
        raise NotFoundError("Story not found")
    tag = db.query(Tag).filter(Tag.id == tag_id, Tag.tree_id == tree_id).first()
    if tag is None:
        raise NotFoundError("Tag not found")

    existing = (
        db.query(StoryTag)
        .filter(StoryTag.story_id == story_id, StoryTag.tag_id == tag_id)
        .first()
    )
    if not existing:
        db.add(StoryTag(story_id=story_id, tag_id=tag_id))
        db.commit()


@router.delete("/{story_id}/tags/{tag_id}", status_code=204)
def untag_story(
    tree_id: uuid.UUID,
    story_id: uuid.UUID,
    tag_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_tree_access(db, tree_id, current_user.id, "editor")
    link = (
        db.query(StoryTag)
        .join(Story)
        .filter(
            Story.tree_id == tree_id,
            StoryTag.story_id == story_id,
            StoryTag.tag_id == tag_id,
        )
        .first()
    )
    if link is None:
        raise NotFoundError("Link not found")
    db.delete(link)
    db.commit()
