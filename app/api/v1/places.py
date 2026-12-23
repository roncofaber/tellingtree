import json
import logging
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.errors import ForbiddenError, NotFoundError
from app.db.session import get_db, get_session_factory
from app.models.person import Person
from app.models.place import Place
from app.models.user import User
from app.schemas.place import (
    GeocodingResetResponse,
    PlaceCreate,
    PlaceDetailResponse,
    PlacePersonRef,
    PlaceResponse,
    PlaceUpdate,
)
from app.services.geocoding import geocode, preprocess_query
from app.services.permission import check_tree_access

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/places", tags=["places"])
tree_router = APIRouter(prefix="/trees/{tree_id}/places", tags=["places"])


def _check_place_editable(db: Session, place_id: uuid.UUID, user: User) -> None:
    """Places are shared between trees: every tree using this one must be editable by the user."""
    if user.is_superadmin:
        return
    tree_ids = (
        db.query(Person.tree_id)
        .filter(
            or_(Person.birth_place_id == place_id, Person.death_place_id == place_id)
        )
        .distinct()
    )
    for (tree_id,) in tree_ids:
        try:
            check_tree_access(db, tree_id, user.id, "editor")
        except ForbiddenError:
            raise ForbiddenError("This place is also used by a tree you cannot edit")


# ─── Global place endpoints ───────────────────────────────────────────────────


@router.get("/search", response_model=list[PlaceResponse])
def search_places(
    q: str = Query(..., min_length=2),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Search existing places, geocode on cache miss."""
    clean_q = preprocess_query(q)

    # 1. Local DB search — prefer prefix matches over substring
    local = (
        db.query(Place).filter(Place.display_name.ilike(f"{clean_q}%")).limit(6).all()
    )
    if not local and clean_q != q:
        local = db.query(Place).filter(Place.display_name.ilike(f"{q}%")).limit(6).all()
    if not local:
        local = (
            db.query(Place)
            .filter(Place.display_name.ilike(f"%{clean_q}%"))
            .limit(6)
            .all()
        )
    if len(local) >= 6:
        return local

    # 2. Geocode via Nominatim for fresh results
    results = geocode(clean_q, limit=6)
    places: list[Place] = list(local)
    seen_ids = {p.id for p in local}

    for r in results:
        existing = None
        if r.lat is not None and r.lon is not None:
            existing = (
                db.query(Place)
                .filter(
                    Place.lat.isnot(None),
                    Place.lon.isnot(None),
                    func.abs(Place.lat - r.lat) < 0.001,
                    func.abs(Place.lon - r.lon) < 0.001,
                )
                .first()
            )
        if existing is None:
            existing = (
                db.query(Place).filter(Place.display_name == r.display_name).first()
            )
        if existing:
            if existing.id not in seen_ids:
                places.append(existing)
                seen_ids.add(existing.id)
            continue

        place = Place(
            display_name=r.display_name,
            city=r.city,
            region=r.region,
            country=r.country,
            country_code=r.country_code,
            lat=r.lat,
            lon=r.lon,
            geocoder="nominatim",
            geocoded_at=datetime.now(UTC),
            osm_id=r.osm_id,
            osm_type=r.osm_type,
            place_type=r.place_type,
        )
        db.add(place)
        db.flush()
        places.append(place)
        seen_ids.add(place.id)

    db.commit()
    for p in places:
        db.refresh(p)
    return places[:6]


@router.post("", response_model=PlaceResponse, status_code=201)
def create_place(
    data: PlaceCreate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    place = Place(**data.model_dump(), geocoder="manual")
    db.add(place)
    db.commit()
    db.refresh(place)
    return place


@router.get("/{place_id}", response_model=PlaceResponse)
def get_place(
    place_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    place = db.get(Place, place_id)
    if not place:
        raise NotFoundError("Place not found")
    return place


@router.put("/{place_id}", response_model=PlaceResponse)
def update_place(
    place_id: uuid.UUID,
    data: PlaceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    place = db.get(Place, place_id)
    if not place:
        raise NotFoundError("Place not found")
    _check_place_editable(db, place_id, current_user)
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(place, k, v)
    place.geocoder = "manual"
    db.commit()
    db.refresh(place)
    return place


@router.delete("/{place_id}", status_code=204)
def delete_place(
    place_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    place = db.get(Place, place_id)
    if not place:
        raise NotFoundError("Place not found")
    _check_place_editable(db, place_id, current_user)
    # Unlink from all persons before deleting
    db.query(Person).filter(Person.birth_place_id == place_id).update(
        {"birth_place_id": None}
    )
    db.query(Person).filter(Person.death_place_id == place_id).update(
        {"death_place_id": None}
    )
    db.delete(place)
    db.commit()


# ─── Per-tree places listing ──────────────────────────────────────────────────


@tree_router.get("", response_model=list[PlaceResponse])
def list_tree_places(
    tree_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all places referenced by persons in this tree."""
    check_tree_access(db, tree_id, current_user.id, "viewer")
    places = (
        db.query(Place)
        .join(
            Person,
            or_(
                Person.birth_place_id == Place.id,
                Person.death_place_id == Place.id,
            ),
        )
        .filter(Person.tree_id == tree_id, Person.deleted_at.is_(None))
        .distinct()
        .all()
    )
    return places


@tree_router.get("/details", response_model=list[PlaceDetailResponse])
def list_tree_places_details(
    tree_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all places in this tree with associated person info."""
    check_tree_access(db, tree_id, current_user.id, "viewer")
    places = (
        db.query(Place)
        .join(
            Person,
            or_(
                Person.birth_place_id == Place.id,
                Person.death_place_id == Place.id,
            ),
        )
        .filter(Person.tree_id == tree_id, Person.deleted_at.is_(None))
        .distinct()
        .all()
    )
    place_ids = [p.id for p in places]
    persons = (
        db.query(Person)
        .filter(
            Person.tree_id == tree_id,
            Person.deleted_at.is_(None),
            or_(
                Person.birth_place_id.in_(place_ids),
                Person.death_place_id.in_(place_ids),
            ),
        )
        .all()
    )
    # Per place, collect {person_id: {name, fields}} so a person who was both
    # born and died at the same place appears once with field="birth, death".
    place_person_map: dict[uuid.UUID, dict[uuid.UUID, dict]] = {
        p.id: {} for p in places
    }
    for person in persons:
        name = (
            " ".join(filter(None, [person.given_name, person.family_name])) or "Unnamed"
        )
        for place_id, field in [
            (person.birth_place_id, "birth"),
            (person.death_place_id, "death"),
        ]:
            if place_id not in place_person_map:
                continue
            if person.id not in place_person_map[place_id]:
                place_person_map[place_id][person.id] = {"name": name, "fields": []}
            place_person_map[place_id][person.id]["fields"].append(field)

    place_persons = {
        place_id: [
            PlacePersonRef(
                id=person_id,
                name=data["name"],
                field=", ".join(sorted(data["fields"])),
            )
            for person_id, data in person_map.items()
        ]
        for place_id, person_map in place_person_map.items()
    }
    return [
        PlaceDetailResponse(
            **PlaceResponse.model_validate(p).model_dump(),
            persons=place_persons.get(p.id, []),
        )
        for p in places
    ]


@tree_router.post("/reset-geocoding", response_model=GeocodingResetResponse)
def reset_tree_geocoding(
    tree_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Unlink all place associations from persons in this tree. Raw location strings are preserved."""
    check_tree_access(db, tree_id, current_user.id, "editor")
    cleared = (
        db.query(Person)
        .filter(
            Person.tree_id == tree_id,
            or_(Person.birth_place_id.isnot(None), Person.death_place_id.isnot(None)),
        )
        .update({"birth_place_id": None, "death_place_id": None})
    )
    db.commit()
    return {"cleared": cleared}


@tree_router.post("/geocode-all")
async def batch_geocode(
    tree_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Geocode all raw locations in a tree. Streams NDJSON progress."""
    check_tree_access(db, tree_id, current_user.id, "editor")

    def generate():
        own_db = get_session_factory()()
        try:
            persons = (
                own_db.query(Person)
                .filter(Person.tree_id == tree_id, Person.deleted_at.is_(None))
                .all()
            )
            raw_map: dict[str, dict] = {}
            for p in persons:
                if p.birth_location and not p.birth_place_id:
                    key = p.birth_location
                    if key not in raw_map:
                        raw_map[key] = {
                            "location": key,
                            "field": "birth",
                            "person_ids": [],
                        }
                    raw_map[key]["person_ids"].append(p.id)
                if p.death_location and not p.death_place_id:
                    key = f"death:{p.death_location}"
                    if key not in raw_map:
                        raw_map[key] = {
                            "location": p.death_location,
                            "field": "death",
                            "person_ids": [],
                        }
                    raw_map[key]["person_ids"].append(p.id)

            items = list(raw_map.values())
            total = len(items)
            linked = 0
            failed = 0

            for i, item in enumerate(items):
                try:
                    results = geocode(preprocess_query(item["location"]), limit=1)
                    if not results:
                        failed += 1
                        yield (
                            json.dumps(
                                {
                                    "phase": "geocoding",
                                    "current": i + 1,
                                    "total": total,
                                    "location": item["location"],
                                    "status": "no_match",
                                }
                            )
                            + "\n"
                        )
                        continue

                    r = results[0]
                    existing = None
                    if r.lat is not None and r.lon is not None:
                        existing = (
                            own_db.query(Place)
                            .filter(
                                Place.lat.isnot(None),
                                Place.lon.isnot(None),
                                func.abs(Place.lat - r.lat) < 0.001,
                                func.abs(Place.lon - r.lon) < 0.001,
                            )
                            .first()
                        )
                    if existing is None:
                        existing = (
                            own_db.query(Place)
                            .filter(Place.display_name == r.display_name)
                            .first()
                        )

                    if existing:
                        place = existing
                    else:
                        place = Place(
                            display_name=r.display_name,
                            city=r.city,
                            region=r.region,
                            country=r.country,
                            country_code=r.country_code,
                            lat=r.lat,
                            lon=r.lon,
                            geocoder="nominatim",
                            geocoded_at=datetime.now(UTC),
                            osm_id=r.osm_id,
                            osm_type=r.osm_type,
                            place_type=r.place_type,
                        )
                        own_db.add(place)
                        own_db.flush()

                    fk = (
                        "birth_place_id"
                        if item["field"] == "birth"
                        else "death_place_id"
                    )
                    for pid in item["person_ids"]:
                        own_db.query(Person).filter(Person.id == pid).update(
                            {fk: place.id}
                        )
                    own_db.commit()
                    linked += 1

                    yield (
                        json.dumps(
                            {
                                "phase": "geocoding",
                                "current": i + 1,
                                "total": total,
                                "location": item["location"],
                                "status": "linked",
                                "display_name": place.display_name,
                            }
                        )
                        + "\n"
                    )
                except Exception:
                    logger.exception("Geocoding failed for a place in tree %s", tree_id)
                    own_db.rollback()
                    failed += 1
                    yield (
                        json.dumps(
                            {
                                "phase": "geocoding",
                                "current": i + 1,
                                "total": total,
                                "location": item["location"],
                                "status": "error",
                            }
                        )
                        + "\n"
                    )

            yield (
                json.dumps(
                    {
                        "phase": "done",
                        "linked": linked,
                        "failed": failed,
                        "total": total,
                    }
                )
                + "\n"
            )
        finally:
            own_db.close()

    return StreamingResponse(generate(), media_type="application/x-ndjson")
