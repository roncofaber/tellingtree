"""GEDCOM 5.5.1 importer using ged4py."""

import codecs
import io
import logging
import os
import re
import sys
import tempfile
import uuid
from collections.abc import Generator
from dataclasses import dataclass, field
from datetime import date

from convertdate import gregorian
from ged4py.calendar import CalendarType
from ged4py.date import (
    DateValueAbout,
    DateValueAfter,
    DateValueBefore,
    DateValueCalculated,
    DateValueEstimated,
    DateValuePeriod,
    DateValuePhrase,
    DateValueRange,
    DateValueSimple,
)
from ged4py.parser import CodecError, guess_codec
from sqlalchemy.orm import Session

from app.models.person import Person
from app.models.relationship import Relationship

logger = logging.getLogger(__name__)

# ─── Result ──────────────────────────────────────────────────────────────────


@dataclass
class ImportResult:
    persons_created: int = 0
    relationships_created: int = 0
    skipped: int = 0
    duplicates_skipped: int = 0
    errors: list[str] = field(default_factory=list)


# ─── Date parsing ─────────────────────────────────────────────────────────────

_MONTH_MAP = {
    "JAN": 1,
    "FEB": 2,
    "MAR": 3,
    "APR": 4,
    "MAY": 5,
    "JUN": 6,
    "JUL": 7,
    "AUG": 8,
    "SEP": 9,
    "OCT": 10,
    "NOV": 11,
    "DEC": 12,
}


def _calendar_to_date(cal) -> date | None:
    """Convert a ged4py CalendarDate to a Python date. Month/day default to 1."""
    if cal is None or cal.bc:
        return None
    try:
        if cal.calendar in (CalendarType.FRENCH_R, CalendarType.HEBREW):
            return date(*gregorian.from_jd(cal.key()[0]))
        y = int(cal.year)
        # ged4py months are string abbreviations ("MAY") or 0/None when absent
        raw_m = cal.month
        if not raw_m:
            m = 0
        elif isinstance(raw_m, int):
            m = raw_m
        else:
            m = _MONTH_MAP.get(str(raw_m).upper(), 0)
        raw_d = cal.day
        d = int(raw_d) if raw_d else 0
        return date(y, m or 1, d or 1)
    except (TypeError, ValueError, OverflowError):
        return None


@dataclass
class ParsedDate:
    date: date | None = None
    precision: str | None = None
    qualifier: str | None = None
    date_2: date | None = None
    precision_2: str | None = None
    original: str | None = None


def _precision(cal) -> str:
    return "day" if cal.day else "month" if cal.month else "year"


_QUALIFIERS = {
    DateValueSimple: "exact",
    DateValueAbout: "about",
    DateValueBefore: "before",
    DateValueAfter: "after",
    DateValueEstimated: "estimated",
    DateValueCalculated: "calculated",
}


def _parse_date(dv) -> ParsedDate:
    """Convert a ged4py DateValue. What cannot be converted is kept as the original text."""
    if dv is None:
        return ParsedDate()
    if isinstance(dv, DateValuePhrase):
        return ParsedDate(original=dv.phrase)

    parsed = ParsedDate(original=str(dv))
    if isinstance(dv, (DateValueRange, DateValuePeriod)):
        start, end = _calendar_to_date(dv.date1), _calendar_to_date(dv.date2)
        if start and end:
            parsed.date, parsed.precision = start, _precision(dv.date1)
            parsed.date_2, parsed.precision_2 = end, _precision(dv.date2)
            parsed.qualifier = "between"
    elif type(dv) in _QUALIFIERS:
        parsed.date = _calendar_to_date(dv.date)
        if parsed.date:
            parsed.precision = _precision(dv.date)
            parsed.qualifier = _QUALIFIERS[type(dv)]
    return parsed


def _get_date_value(record):
    """Extract DateValue from a DATE sub-record."""
    if record is None:
        return None
    date_rec = record.sub_tag("DATE")
    if date_rec is None:
        return None
    return date_rec.value


def _parse_location(plac: str | None) -> str | None:
    return plac.strip() if plac else None


def _normalize_xref(xref: str | None) -> str | None:
    """Strip @ signs from xref IDs like @I1@."""
    if not xref:
        return None
    return xref.strip("@").strip()


def _decode_gedcom(content: bytes) -> str:
    """Decode by BOM, then as UTF-8, then by the encoding declared in the header (ANSEL, ANSI...)."""
    if content.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return content.decode("utf-16", errors="replace")
    try:
        return content.decode("utf-8-sig")
    except UnicodeDecodeError:
        pass
    try:
        codec, _ = guess_codec(io.BytesIO(content), errors="replace", warn=False)
    except (CodecError, UnicodeError):
        codec = "cp1252"
    if codec.lower().startswith("utf"):
        codec = "cp1252"
    return content.decode(codec, errors="replace")


def _sanitize_gedcom(content: bytes) -> bytes:
    """Strip malformed lines from GEDCOM (e.g. raw HTML in NOTE records without level prefix)."""
    lines = _decode_gedcom(content).splitlines(keepends=True)
    fixed: list[str] = []
    for line in lines:
        stripped = line.lstrip()
        if stripped.startswith("1 CHAR "):
            fixed.append("1 CHAR UTF-8\n")
        elif not stripped or stripped[0].isdigit():
            fixed.append(line)
    return "".join(fixed).encode("utf-8")


# ─── Main importer ────────────────────────────────────────────────────────────


def import_gedcom_streaming(
    db: Session,
    tree_id: uuid.UUID,
    content: bytes,
) -> Generator[dict, None, None]:
    """Import a GEDCOM file, yielding progress events."""
    from ged4py.parser import GedcomReader

    result = ImportResult()
    content = _sanitize_gedcom(content)
    yield {"phase": "parsing"}

    tmp_fd, tmp_path = tempfile.mkstemp(suffix=".ged")
    try:
        os.write(tmp_fd, content)
        os.close(tmp_fd)

        prev_limit = sys.getrecursionlimit()
        sys.setrecursionlimit(max(prev_limit, 10000))
        try:
            with GedcomReader(tmp_path) as reader:
                source = reader.header.sub_tag_value("SOUR") if reader.header else None
                indi_records = list(reader.records0("INDI"))
                total_indi = len(indi_records)
                xref_map: dict[str, uuid.UUID] = {}
                known_persons = _build_person_index(db, tree_id)

                for i, indi in enumerate(indi_records):
                    try:
                        person = _build_person(
                            indi, tree_id, marnm_is_maiden=source == "TellingTree"
                        )
                        xref_key = _normalize_xref(indi.xref_id)
                        existing_id = _match_existing_person(person, known_persons)
                        if existing_id:
                            result.duplicates_skipped += 1
                        else:
                            with db.begin_nested():
                                db.add(person)
                            result.persons_created += 1
                        if xref_key:
                            xref_map[xref_key] = existing_id or person.id
                    except Exception as e:
                        logger.warning(
                            "Skipped GEDCOM record %s", indi.xref_id, exc_info=True
                        )
                        result.errors.append(f"INDI {indi.xref_id}: {e}")
                        result.skipped += 1
                    if i % 50 == 0:
                        db.commit()
                        yield {
                            "phase": "persons",
                            "current": i + 1,
                            "total": total_indi,
                        }
                db.commit()
                yield {"phase": "persons", "current": total_indi, "total": total_indi}

                fam_records = list(reader.records0("FAM"))
                total_fam = len(fam_records)
                known_rels = _build_relationship_set(db, tree_id)

                for i, fam in enumerate(fam_records):
                    try:
                        with db.begin_nested():
                            _process_family(
                                db, tree_id, fam, xref_map, result, known_rels
                            )
                    except Exception as e:
                        logger.warning(
                            "Skipped GEDCOM record %s", fam.xref_id, exc_info=True
                        )
                        result.errors.append(f"FAM {fam.xref_id}: {e}")
                        result.skipped += 1
                    if i % 50 == 0:
                        db.commit()
                        yield {
                            "phase": "relationships",
                            "current": i + 1,
                            "total": total_fam,
                        }
                db.commit()
        finally:
            sys.setrecursionlimit(prev_limit)

    except Exception as e:
        logger.exception("GEDCOM import failed for tree %s", tree_id)
        result.errors.append(f"Fatal parse error: {e}")
    finally:
        os.unlink(tmp_path)

    yield {
        "phase": "done",
        "persons_created": result.persons_created,
        "relationships_created": result.relationships_created,
        "duplicates_skipped": result.duplicates_skipped,
        "skipped": result.skipped,
        "errors": result.errors[:50],
    }


# ─── Duplicate detection ─────────────────────────────────────────────────────


def _person_key(given: str | None, family: str | None, birth: date | None) -> tuple:
    return ((given or "").strip().lower(), (family or "").strip().lower(), birth)


def _build_person_index(
    db: Session, tree_id: uuid.UUID
) -> dict[tuple, list[uuid.UUID]]:
    """Index the persons already in the tree by name and birth date."""
    index: dict[tuple, list[uuid.UUID]] = {}
    rows = (
        db.query(Person.id, Person.given_name, Person.family_name, Person.birth_date)
        .filter(
            Person.tree_id == tree_id,
            Person.deleted_at.is_(None),
        )
        .order_by(Person.created_at, Person.id)
    )
    for pid, given, family, birth in rows:
        index.setdefault(_person_key(given, family, birth), []).append(pid)
    return index


def _build_relationship_set(db: Session, tree_id: uuid.UUID) -> set[tuple]:
    """Load existing relationships into an in-memory set for O(1) lookups."""
    rows = (
        db.query(
            Relationship.person_a_id,
            Relationship.person_b_id,
            Relationship.relationship_type,
        )
        .filter(Relationship.tree_id == tree_id)
        .all()
    )
    s: set[tuple] = set()
    for a, b, t in rows:
        s.add((a, b, t))
        s.add((b, a, t))
    return s


def _match_existing_person(
    person: Person, index: dict[tuple, list[uuid.UUID]]
) -> uuid.UUID | None:
    """Return the existing person this record duplicates.

    Each existing person matches one record only, so namesakes in the file are kept.
    """
    key = _person_key(person.given_name, person.family_name, person.birth_date)
    if not key[0] and not key[1]:
        return None
    matches = index.get(key)
    return matches.pop(0) if matches else None


# ─── Individual import ────────────────────────────────────────────────────────

# Without a death record, people born longer ago than this are not assumed to be living
_MAX_LIVING_AGE = 110


def _trunc(value: str | None, maxlen: int = 500) -> str | None:
    if value and len(value) > maxlen:
        return value[:maxlen]
    return value


def _title_case(name: str | None) -> str | None:
    """Convert ALL CAPS surname to title case: RONCORONI → Roncoroni, O'BRIEN → O'Brien."""
    if not name:
        return name
    if name == name.upper() and len(name) > 1:
        return name.title()
    return name


def _extract_nickname(given: str | None) -> tuple[str | None, str | None]:
    """Extract nickname from given name if present in quotes or parentheses.
    'Giovanni "Nino"' → ('Giovanni', 'Nino')
    'Maria (Mimi)' → ('Maria', 'Mimi')
    """
    if not given:
        return given, None
    m = re.search(r'"([^"]+)"', given)
    if m:
        nick = m.group(1).strip()
        clean = given[: m.start()].strip() + " " + given[m.end() :].strip()
        return clean.strip() or None, nick or None
    m = re.search(r"\(([^)]+)\)", given)
    if m:
        nick = m.group(1).strip()
        clean = given[: m.start()].strip() + " " + given[m.end() :].strip()
        return clean.strip() or None, nick or None
    return given, None


def _surnames(
    indi, surname: str | None, marnm_is_maiden: bool
) -> tuple[str | None, str | None]:
    """Return (family name, maiden name) from the NAME surname and any married or maiden name.

    Married names come as _MARNM (MyHeritage and others) or as a NAME of TYPE married, and leave
    the birth surname in the main NAME. Older TellingTree exports used _MARNM for the maiden name.
    """
    names = indi.sub_tags("NAME")
    tagged = next(
        (
            value
            for rec in (*names, indi)
            for tag in ("_MARNM", "_MARN")
            if (value := rec.sub_tag_value(tag))
        ),
        None,
    )
    if tagged:
        # Some programs write the full name: "Maria /Rossi/"
        between_slashes = re.search(r"/([^/]*)/", tagged)
        tagged = (
            between_slashes.group(1) if between_slashes else tagged
        ).strip() or None
    if tagged and marnm_is_maiden:
        return surname, tagged

    by_type = {
        str(rec.sub_tag_value("TYPE")).lower(): rec.sub_tag_value("SURN")
        or rec.value[1].strip()
        for rec in names[1:]
        if rec.sub_tag_value("TYPE")
    }
    married = tagged or by_type.get("married")
    if married and married != surname:
        return married, surname
    return surname, by_type.get("maiden") or by_type.get("birth") or None


def _build_person(indi, tree_id: uuid.UUID, marnm_is_maiden: bool = False) -> Person:
    given_name = None
    family_name = None
    maiden_name = None
    nickname = None

    name_rec = indi.sub_tag("NAME")
    if name_rec is not None:
        given_name = name_rec.sub_tag_value("GIVN") or None
        raw_surn = name_rec.sub_tag_value("SURN")
        if raw_surn:
            family_name = raw_surn.strip("/").strip() or None
        # Nickname: GEDCOM NICK tag
        nickname = name_rec.sub_tag_value("NICK") or indi.sub_tag_value("NICK") or None
        # GIVN and SURN are optional: fall back to NAME, parsed as (given, surname, suffix)
        name = name_rec.value
        if not given_name:
            given_name = " ".join(filter(None, (name[0], name[2]))).strip() or None
        if not family_name:
            family_name = name[1].strip() or None
        family_name, maiden_name = _surnames(indi, family_name, marnm_is_maiden)

    # Extract nickname from given name if embedded in quotes/parens
    if not nickname and given_name:
        given_name, nickname = _extract_nickname(given_name)

    # De-capitalize ALL CAPS surnames
    family_name = _title_case(family_name)
    maiden_name = _title_case(maiden_name)

    # Sex
    sex_val = indi.sub_tag_value("SEX")
    gender = {"M": "male", "F": "female"}.get(sex_val or "", None)

    # Birth
    birt = indi.sub_tag("BIRT")
    birth = _parse_date(_get_date_value(birt))
    b_loc = _parse_location(birt.sub_tag_value("PLAC") if birt else None)

    # Death
    deat = indi.sub_tag("DEAT")
    death = _parse_date(_get_date_value(deat))
    d_loc = _parse_location(deat.sub_tag_value("PLAC") if deat else None)
    if deat is not None:
        is_living = False
    elif indi.sub_tag_value("_LIVING") == "Y":
        is_living = True
    else:
        too_old = (
            birth.date is not None
            and date.today().year - birth.date.year > _MAX_LIVING_AGE
        )
        is_living = None if too_old else True

    # Occupation (first occurrence)
    occupation = indi.sub_tag_value("OCCU") or None

    # Education (first occurrence)
    education = indi.sub_tag_value("EDUC") or None

    # Nationalities (all occurrences)
    nationalities = [r.value for r in indi.sub_tags("NATI") if r.value] or None

    # Bio from NOTE (concatenate multiple notes)
    notes = []
    for note_rec in indi.sub_tags("NOTE"):
        val = note_rec.value
        if val and not str(val).startswith("@"):  # skip xref notes
            notes.append(str(val).strip())
    bio = "\n\n".join(notes) or None

    return Person(
        tree_id=tree_id,
        given_name=_trunc(given_name),
        family_name=_trunc(family_name),
        maiden_name=_trunc(maiden_name),
        nickname=_trunc(nickname, 255),
        gender=_trunc(gender, 50),
        birth_date=birth.date,
        birth_date_precision=birth.precision,
        birth_date_qualifier=birth.qualifier,
        birth_date_2=birth.date_2,
        birth_date_2_precision=birth.precision_2,
        birth_date_original=_trunc(birth.original, 255),
        birth_location=_trunc(b_loc, 255),
        death_date=death.date,
        death_date_precision=death.precision,
        death_date_qualifier=death.qualifier,
        death_date_2=death.date_2,
        death_date_2_precision=death.precision_2,
        death_date_original=_trunc(death.original, 255),
        death_location=_trunc(d_loc, 255),
        is_living=is_living,
        occupation=_trunc(occupation, 255),
        education=education,
        nationalities=nationalities,
        bio=bio,
    )


# ─── Family import ────────────────────────────────────────────────────────────


def _resolve_rec(rec, xref_map: dict[str, uuid.UUID]) -> uuid.UUID | None:
    """Resolve a ged4py record (which may be the linked INDI itself) to a person UUID."""
    if rec is None:
        return None
    # ged4py resolves xref pointers, so rec may be the actual Individual record
    xref = getattr(rec, "xref_id", None) or getattr(rec, "value", None)
    key = _normalize_xref(str(xref) if xref else None)
    return xref_map.get(key) if key else None


def _process_family(
    db: Session,
    tree_id: uuid.UUID,
    fam,
    xref_map: dict[str, uuid.UUID],
    result: ImportResult,
    known_rels: set[tuple],
) -> None:
    husb_id = _resolve_rec(fam.sub_tag("HUSB"), xref_map)
    wife_id = _resolve_rec(fam.sub_tag("WIFE"), xref_map)

    # Spouse relationship
    if husb_id and wife_id:
        rkey = (husb_id, wife_id, "spouse")
        if rkey not in known_rels:
            marr = fam.sub_tag("MARR")
            married = _parse_date(_get_date_value(marr))
            div = fam.sub_tag("DIV")
            divorced = _parse_date(_get_date_value(div))
            db.add(
                Relationship(
                    tree_id=tree_id,
                    person_a_id=husb_id,
                    person_b_id=wife_id,
                    relationship_type="spouse",
                    start_date=married.date,
                    start_date_precision=married.precision,
                    end_date=divorced.date,
                    end_date_precision=divorced.precision,
                )
            )
            known_rels.add(rkey)
            known_rels.add((wife_id, husb_id, "spouse"))
            result.relationships_created += 1

    # Parent-child relationships
    for chil_rec in fam.sub_tags("CHIL"):
        chil_id = _resolve_rec(chil_rec, xref_map)
        if not chil_id:
            result.skipped += 1
            continue
        for parent_id in filter(None, [husb_id, wife_id]):
            rkey = (parent_id, chil_id, "parent")
            if rkey in known_rels:
                continue
            db.add(
                Relationship(
                    tree_id=tree_id,
                    person_a_id=parent_id,
                    person_b_id=chil_id,
                    relationship_type="parent",
                )
            )
            known_rels.add(rkey)
            known_rels.add((chil_id, parent_id, "parent"))
            result.relationships_created += 1
