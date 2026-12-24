"""Community reports. Residents need no account; they follow a report with its lookup code.

Codes count up (EL-036), so the resident also gets a random key: EL-036-K7Q3. Without the key a report
cannot be read, answered, confirmed or reopened as the resident; a wrong key looks like a missing report.
Staff open a report by its plain code; a company only for projects it takes part in now. The key is
returned once on sending and then only to whoever already gave it, never to staff or companies.

Rules: a developer can reply but never close a report; only a moderator closes; the resident can
reopen. The reporter's name and contact are returned to moderators only, and each view is logged.
A resident may pin the exact point on a map: it is stored to 5 decimals (about 1 m), must lie on the
region's map, and is shown to moderators only; public views place the report at its project.
"""

import hmac
from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...config import region_config
from ...core import audit
from ...db import get_db
from ...models import Person, Project, Report, ReportMessage, aware
from ..identity.service import current_person, require_role, sees_project

router = APIRouter(prefix="/api/reports", tags=["reports"])
CATEGORIES = {"noise", "water", "power_line", "forest", "landslide", "other"}
staff = require_role("moderator", "administrator")
moderator = require_role("moderator")
REACH_DEG = 2.0  # same reach as the base map around the region centre


def report_out(db: Session, r: Report, reviewer: bool = False, holder: bool = False) -> dict:
    p = db.get(Project, r.project_id) if r.project_id else None
    out = {
        "code": r.code,
        "region": r.region,
        "project_id": r.project_id,
        "project_name": p.name if p else None,
        "category": r.category,
        "title": r.title,
        "text": r.text,
        "language": r.language,
        "place": r.place,
        "happened_at": aware(r.happened_at).isoformat(),
        "created_at": aware(r.created_at).isoformat(),
        "status": r.status,
        "reply_due": r.reply_due.isoformat() if r.reply_due else None,
        "linked_to": r.linked_to,
        "linked_event": r.linked_event,
        "attachment": r.attachment,
        "keep_private": r.keep_private,
        "is_sample": r.is_sample,
        "messages": [
            {
                "author_kind": m.author_kind,
                "author_org": m.author_org,
                "text": m.text,
                "at": aware(m.at).isoformat(),
            }
            for m in db.scalars(
                select(ReportMessage).where(ReportMessage.report_code == r.code).order_by(ReportMessage.at)
            )
        ],
        "timeline": timeline(db, r),
    }
    if reviewer:
        out["reporter"] = {"name": r.reporter_name, "contact": r.reporter_contact}
        out["exact"] = {"lon": r.lon, "lat": r.lat}
    if holder:
        out["lookup_code"] = f"{r.code}-{r.check_key}"
    return out


def timeline(db: Session, r: Report) -> list[dict]:
    from ...models import AuditEntry

    q = select(AuditEntry).where(AuditEntry.object_type == "report", AuditEntry.object_id == r.code)
    return [
        {
            "action": a.action,
            "at": aware(a.at).isoformat(),
            "data": {k: v for k, v in a.data.items() if k != "reason"},
        }
        for a in db.scalars(q.order_by(AuditEntry.seq))
    ]


def find(db: Session, code: str) -> tuple[Report, bool]:
    """The report, and whether the caller gave its key: EL-026 (staff) or EL-026-H7QK (the resident)."""
    parts = code.strip().upper().split("-")
    r = db.get(Report, "-".join(parts[:2])) if len(parts) in (2, 3) else None
    key = parts[2] if len(parts) == 3 else None
    if not r or (key is not None and not hmac.compare_digest(key.encode(), r.check_key.encode())):
        raise HTTPException(404, "report_not_found")
    return r, key is not None


def find_as_holder(db: Session, code: str) -> Report:
    r, holder = find(db, code)
    if not holder:
        raise HTTPException(404, "report_not_found")  # same answer as a missing report
    return r


def may_open(db: Session, person: Person | None, r: Report) -> bool:
    if person is None:
        return False
    if person.role in ("moderator", "administrator"):
        return True
    return person.site == "corp" and sees_project(db, person, r.project_id)


def as_resident(person: Person | None) -> bool:
    return person is None or person.role == "resident"


class ReportIn(BaseModel):
    region: str = "da-nang"
    project_id: str | None = None
    category: str
    title: str = Field(min_length=3, max_length=120)
    text: str = Field(min_length=3, max_length=4000)
    language: str = "vi"
    place: str = Field(max_length=120)
    lon: float | None = Field(default=None, ge=-180, le=180)
    lat: float | None = Field(default=None, ge=-90, le=90)
    happened_at: datetime | None = None
    reporter_name: str | None = Field(default=None, max_length=80)
    reporter_contact: str | None = Field(default=None, max_length=80)
    keep_private: bool = True
    attachment: str | None = Field(default=None, max_length=120)


def pinned_point(body: ReportIn) -> tuple[float | None, float | None]:
    if body.lon is None and body.lat is None:
        return None, None
    if body.lon is None or body.lat is None:
        raise HTTPException(422, "location_incomplete")
    try:
        cx, cy = region_config(body.region)["center"]
    except KeyError as e:
        raise HTTPException(404, "region_not_found") from e
    if abs(body.lon - cx) > REACH_DEG or abs(body.lat - cy) > REACH_DEG:
        raise HTTPException(422, "location_outside_region")
    return round(body.lon, 5), round(body.lat, 5)


@router.post("", status_code=201)
def create(body: ReportIn, db: Session = Depends(get_db)):
    if body.category not in CATEGORIES:
        raise HTTPException(422, "invalid_category")
    if body.project_id and not db.get(Project, body.project_id):
        raise HTTPException(404, "project_not_found")
    lon, lat = pinned_point(body)
    n = db.scalar(select(func.count()).select_from(Report)) or 0
    code = f"EL-{30 + n:03d}"
    while db.get(Report, code):
        n += 1
        code = f"EL-{30 + n:03d}"
    r = Report(
        code=code,
        region=body.region,
        project_id=body.project_id,
        category=body.category,
        title=body.title,
        text=body.text,
        language=body.language,
        place=body.place,
        lon=lon,
        lat=lat,
        happened_at=body.happened_at or datetime.now(UTC),
        reporter_name=body.reporter_name,
        reporter_contact=body.reporter_contact,
        keep_private=body.keep_private,
        attachment=body.attachment,
        status="new",
        reply_due=date.today() + timedelta(days=3),
        is_sample=False,
    )
    db.add(r)
    db.flush()
    audit.append(db, "resident", "report.received", "report", code, {"category": body.category}, public=False)
    db.commit()
    return report_out(db, r, holder=True)


@router.get("/{code}")
def read(code: str, db: Session = Depends(get_db), person: Person | None = Depends(current_person)):
    """What the resident sees with the key: status and answers, never the reporter's identity."""
    r, holder = find(db, code)
    if not holder and not may_open(db, person, r):
        raise HTTPException(404, "report_not_found")
    return report_out(db, r, holder=holder)


@router.get("")
def list_reports(
    region: str = "da-nang",
    db: Session = Depends(get_db),
    person: Person = Depends(staff),
):
    q = select(Report).where(Report.region == region).order_by(Report.created_at.desc())
    return [report_out(db, r) for r in db.scalars(q)]


@router.get("/{code}/review")
def read_review(code: str, db: Session = Depends(get_db), person: Person = Depends(moderator)):
    r, _ = find(db, code)
    audit.append(db, person.id, "report.identity_viewed", "report", r.code)
    db.commit()
    return report_out(db, r, reviewer=True)


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    kind: str | None = None  # for developer replies: fixed, need_more_time, not_caused_by_us


@router.post("/{code}/messages")
def message(
    code: str, body: MessageIn, db: Session = Depends(get_db), person: Person | None = Depends(current_person)
):
    resident = as_resident(person)
    r = find_as_holder(db, code) if resident else find(db, code)[0]
    if resident:
        kind, org = "resident", None
    elif person.role == "moderator":
        kind, org = "moderator", None
    elif person.site == "corp":
        # a company answers only for projects it takes part in now
        if not sees_project(db, person, r.project_id):
            raise HTTPException(403, "project_out_of_scope")
        kind, org = "developer", _owner_name(db, r)
        if r.status in ("accepted", "new", "reopened"):
            r.status = "being_fixed"
    else:
        raise HTTPException(403, "role_not_allowed")
    db.add(ReportMessage(report_code=r.code, author_kind=kind, author_org=org, text=body.text))
    audit.append(
        db,
        person.id if person else "resident",
        f"report.reply_{kind}",
        "report",
        r.code,
        {"kind": body.kind} if body.kind else {},
        public=kind == "developer",
    )
    db.commit()
    return report_out(db, r, holder=resident)


def _owner_name(db: Session, r: Report) -> str | None:
    from ...models import Organisation, Participation

    if not r.project_id:
        return None
    part = db.scalars(
        select(Participation).where(Participation.project_id == r.project_id, Participation.role == "owner")
    ).first()
    return db.get(Organisation, part.org_id).name if part else None


class ActionIn(BaseModel):
    action: str  # accept, reject, close, reopen, join
    reason: str = ""
    join_with: str | None = None


MODERATOR_ACTIONS = {"accept": "accepted", "reject": "rejected", "close": "closed", "join": None}


@router.post("/{code}/actions")
def act(
    code: str, body: ActionIn, db: Session = Depends(get_db), person: Person | None = Depends(current_person)
):
    resident = as_resident(person)
    holder = resident and body.action in ("reopen", "fixed_confirmed")
    r = find_as_holder(db, code) if holder else find(db, code)[0]
    if body.action == "reopen":
        # the resident (no account, holds the lookup code) or a moderator can reopen a closed report
        if r.status != "closed":
            raise HTTPException(409, "only_closed_reports_reopen")
        if not resident and person.role != "moderator":
            raise HTTPException(403, "role_not_allowed")
        r.status = "reopened"
        r.reply_due = date.today() + timedelta(days=3)
    elif body.action == "fixed_confirmed":
        if not resident:
            raise HTTPException(403, "role_not_allowed")  # only the resident confirms a fix
        if r.status not in ("being_fixed", "closed"):
            raise HTTPException(409, "not_being_fixed")
    elif body.action in MODERATOR_ACTIONS:
        if not person or person.role != "moderator":
            # developers in particular can never close a report, even about their own project
            raise HTTPException(403, "moderator_only")
        if body.action == "join":
            if not body.join_with or not db.get(Report, body.join_with):
                raise HTTPException(422, "join_with_required")
            r.linked_to = body.join_with
        else:
            if body.action == "reject" and not body.reason.strip():
                raise HTTPException(422, "reason_required")
            r.status = MODERATOR_ACTIONS[body.action]
    else:
        raise HTTPException(422, "unknown_action")
    audit.append(
        db,
        person.id if person else "resident",
        f"report.{body.action}",
        "report",
        r.code,
        {"reason": body.reason[:500]} if body.reason else {},
        public=body.action in ("close", "reopen"),
    )
    db.commit()
    return report_out(db, r, holder=holder)
