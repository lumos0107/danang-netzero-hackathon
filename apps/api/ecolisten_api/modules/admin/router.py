"""Admin and moderator site: queue by region, documents, campaigns, devices, users, audit log."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...core import audit
from ...db import get_db
from ...models import (
    AuditEntry,
    Campaign,
    Document,
    Event,
    Membership,
    Organisation,
    Participation,
    Person,
    Project,
    Report,
    Station,
    aware,
)
from ..detectors import onnx_detector
from ..events.router import event_out
from ..identity.service import require_role
from ..sites.router import document_out

router = APIRouter(prefix="/api/admin", tags=["admin"])
staff = require_role("moderator", "administrator")
moderator = require_role("moderator")
URGENCY = {
    "gunshot": "high",
    "loud_sound": "high",
    "machinery": "medium",
    "gibbon": "medium",
    "dolphin": "high",
}


@router.get("/operations")
def operations(region: str = "da-nang", db: Session = Depends(get_db), person: Person = Depends(staff)):
    now = datetime.now(UTC)
    events = list(
        db.scalars(select(Event).where(Event.region == region, Event.status == "open", Event.step == 4))
    )
    reports = list(
        db.scalars(select(Report).where(Report.region == region, Report.status.in_(("new", "reopened"))))
    )
    docs = list(db.scalars(select(Document).where(Document.region == region, Document.status == "to_check")))
    stations = list(db.scalars(select(Station).where(Station.region == region, Station.id != "MIC-LAPTOP")))
    queue = []
    for e in events:
        queue.append(
            {
                "type": "event",
                "code": e.code,
                "label": e.label,
                "project_id": e.project_id,
                "at": aware(e.start).isoformat(),
                "score": round(e.score, 2),
                "detector": e.detector,
                "urgency": URGENCY.get(e.label, "medium"),
                "is_demo": e.is_demo,
            }
        )
    for r in reports:
        queue.append(
            {
                "type": "report",
                "code": r.code,
                "label": r.category,
                "title": r.title,
                "project_id": r.project_id,
                "at": aware(r.created_at).isoformat(),
                "urgency": "high" if r.category in ("noise", "landslide", "water") else "medium",
            }
        )
    for d in docs:
        queue.append(
            {
                "type": "document",
                "code": d.id,
                "title": d.title,
                "project_id": d.project_id,
                "at": d.updated.isoformat(),
                "urgency": "medium",
                "comments": d.comments,
                "unanswered": d.comments - d.answered,
            }
        )
    for s in stations:
        if not s.online:
            queue.append(
                {
                    "type": "station",
                    "code": s.id,
                    "project_id": s.project_id,
                    "at": aware(s.last_upload).isoformat(),
                    "urgency": "low",
                    "battery_pct": s.battery_pct,
                }
            )
    rank = {"high": 0, "medium": 1, "low": 2}
    queue.sort(key=lambda q: (rank[q["urgency"]], q["at"]))
    oldest = min((aware(e.start) for e in events), default=None)
    return {
        "alerts_to_check": len(events),
        "oldest_alert_min": round((now - oldest).total_seconds() / 60) if oldest else None,
        "reports_to_check": len(reports),
        "documents_to_approve": len(docs),
        "recorders_online": sum(s.online for s in stations),
        "recorders_total": len(stations),
        "offline": [s.id for s in stations if not s.online],
        "queue": queue,
        "map": [{"type": q["type"], "code": q["code"], "project_id": q.get("project_id")} for q in queue],
    }


@router.get("/alerts")
def alerts(region: str = "da-nang", db: Session = Depends(get_db), person: Person = Depends(staff)):
    q = (
        select(Event)
        .where(Event.region == region, Event.status == "open")
        .order_by(Event.step, Event.start.desc())
    )
    return [event_out(db, e) | {"urgency": URGENCY.get(e.label, "medium")} for e in db.scalars(q)]


@router.get("/documents")
def documents(region: str = "da-nang", db: Session = Depends(get_db), person: Person = Depends(staff)):
    q = (
        select(Document)
        .where(Document.region == region)
        .order_by(Document.status.desc(), Document.updated.desc())
    )
    out = []
    for d in db.scalars(q):
        p = db.get(Project, d.project_id) if d.project_id else None
        out.append(document_out(d) | {"project_name": p.name if p else None})
    return out


class DocAction(BaseModel):
    action: str  # approve, send_back
    notes: str = ""


@router.post("/documents/{doc_id}/actions")
def document_action(
    doc_id: str,
    body: DocAction,
    db: Session = Depends(get_db),
    person: Person = Depends(moderator),
):
    d = db.get(Document, doc_id)
    if not d:
        raise HTTPException(404, "document_not_found")
    if body.action == "approve":
        d.status, d.visibility = "approved", "public"
    elif body.action == "send_back":
        if not body.notes.strip():
            raise HTTPException(422, "notes_required")
        d.status = "sent_back"
    else:
        raise HTTPException(422, "unknown_action")
    audit.append(
        db,
        person.id,
        f"document.{body.action}",
        "document",
        d.id,
        {"version": d.version},
        public=body.action == "approve",
    )
    db.commit()
    return document_out(d)


@router.get("/campaigns")
def campaigns(region: str = "da-nang", db: Session = Depends(get_db), person: Person = Depends(staff)):
    out = []
    for c in db.scalars(select(Campaign).where(Campaign.region == region)):
        p = db.get(Project, c.project_id)
        out.append(
            {
                "code": c.code,
                "title": c.title,
                "project_id": c.project_id,
                "project_name": p.name,
                "from_report": c.from_report,
                "start": c.start.isoformat(),
                "end": c.end.isoformat(),
                "status": c.status,
                "tasks": c.tasks,
                "is_sample": c.is_sample,
            }
        )
    return out


@router.get("/devices")
def devices(db: Session = Depends(get_db), person: Person = Depends(staff)):
    stations = list(db.scalars(select(Station).order_by(Station.id)))
    return {
        "stations": [
            {
                "id": s.id,
                "region": s.region,
                "project_id": s.project_id,
                "project_name": (db.get(Project, s.project_id).name if s.project_id else None),
                "place": s.place,
                "battery_pct": s.battery_pct,
                "online": s.online,
                "last_upload": aware(s.last_upload).isoformat(),
                "model": s.model,
                "is_sample": s.is_sample,
            }
            for s in stations
        ],
        "models": [
            {"name": m.name, "label": m.label, "status": m.status, "threshold": m.threshold}
            for m in onnx_detector.registry()
        ],
    }


@router.get("/users")
def users(db: Session = Depends(get_db), person: Person = Depends(staff)):
    orgs = []
    for o in db.scalars(select(Organisation).order_by(Organisation.name)):
        parts = list(db.scalars(select(Participation).where(Participation.org_id == o.id)))
        regions = sorted({db.get(Project, p.project_id).region for p in parts})
        people = db.scalar(select(func.count()).select_from(Membership).where(Membership.org_id == o.id))
        parent = db.get(Organisation, o.parent_id).name if o.parent_id else None
        orgs.append(
            {
                "id": o.id,
                "name": o.name,
                "kind": o.kind,
                "parent": parent,
                "regions": regions,
                "projects": len({p.project_id for p in parts}),
                "people": people,
                "verified": o.verified,
                "is_sample": o.is_sample,
            }
        )
    return {"organisations": orgs}


@router.get("/audit")
def audit_log(limit: int = 100, db: Session = Depends(get_db), person: Person = Depends(staff)):
    q = select(AuditEntry).order_by(AuditEntry.seq.desc()).limit(min(limit, 500))
    rows = []
    for a in db.scalars(q):
        actor = db.get(Person, a.actor)
        rows.append(
            {
                "seq": a.seq,
                "at": aware(a.at).isoformat(),
                "actor": actor.name if actor else a.actor,
                "action": a.action,
                "object_type": a.object_type,
                "object_id": a.object_id,
                "data": a.data,
                "public": a.public,
                "hash": a.hash,
            }
        )
    return {"entries": rows, "chain_broken_at": audit.verify(db)}
