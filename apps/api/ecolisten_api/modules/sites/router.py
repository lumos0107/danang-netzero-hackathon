"""Public (resident) endpoints. No sign-in. Nothing here returns exact recorder or species points."""

from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...config import region_config
from ...db import get_db
from ...models import (
    AuditEntry,
    Commune,
    Document,
    Event,
    Organisation,
    Participation,
    Project,
    Region,
    Report,
    Station,
    aware,
)
from . import public

router = APIRouter(prefix="/api", tags=["public"])

OPEN_REPORT = ("new", "accepted", "being_fixed", "reopened", "question")


def project_brief(db: Session, p: Project) -> dict:
    open_reports = db.scalar(
        select(func.count())
        .select_from(Report)
        .where(Report.project_id == p.id, Report.status.in_(OPEN_REPORT))
    )
    return {
        "id": p.id,
        "name": p.name,
        "region": p.region,
        "kind": p.kind,
        "stage": p.stage,
        "capacity_mw": p.capacity_mw,
        "voltage_kv": p.voltage_kv,
        "lon": p.lon,
        "lat": p.lat,
        "location_precision": p.location_precision,
        "location_source": p.location_source,
        "data_source": p.data_source,
        "communes": [c.commune for c in p.communes],
        "commissioned": p.commissioned,
        "expected_finish": p.expected_finish,
        "comments_close": p.comments_close.isoformat() if p.comments_close else None,
        "open_reports": open_reports,
        "is_sample": p.is_sample,
    }


@router.get("/regions")
def regions(db: Session = Depends(get_db)):
    out = []
    for r in db.scalars(select(Region).order_by(Region.code)):
        cfg = region_config(r.code)
        n = db.scalar(select(func.count()).select_from(Project).where(Project.region == r.code))
        out.append(
            {
                "code": r.code,
                "name": r.name,
                "center": cfg["center"],
                "zoom": cfg["zoom"],
                "basemap": cfg["basemap"],
                "projects": n,
                "is_sample": r.is_sample,
            }
        )
    return out


@router.get("/map")
def map_data(region: str = "da-nang", db: Session = Depends(get_db)):
    projects = [project_brief(db, p) for p in db.scalars(select(Project).where(Project.region == region))]
    communes = [
        {
            "pcode": c.pcode,
            "name": c.name,
            "lon": c.lon,
            "lat": c.lat,
            "area_km2": c.area_km2,
            "tree_cover_pct": c.tree_cover_pct,
            "reserve": c.reserve,
            "mw_operating": c.mw_operating,
            "mw_under_construction": c.mw_under_construction,
            "mw_candidate": c.mw_candidate,
        }
        for c in db.scalars(select(Commune).where(Commune.region == region))
    ]
    reports = []
    for r in db.scalars(select(Report).where(Report.region == region, Report.status.in_(OPEN_REPORT))):
        p = db.get(Project, r.project_id) if r.project_id else None
        if p:  # shown at the project it concerns; the reporter's exact point stays private
            reports.append(
                {"code": r.code, "category": r.category, "project_id": p.id, "lon": p.lon, "lat": p.lat}
            )
    return {
        "region": region,
        "projects": projects,
        "communes": communes,
        "reports": reports,
        "species_areas": public.public_alerts(db, region),
        "pending_publication": public.pending_public(db, region),
        "public_rules": region_config(region)["public"],
    }


@router.get("/projects")
def list_projects(region: str | None = None, db: Session = Depends(get_db)):
    q = select(Project).order_by(Project.name)
    if region:
        q = q.where(Project.region == region)
    return [project_brief(db, p) for p in db.scalars(q)]


@router.get("/projects/{pid}")
def project_public(pid: str, db: Session = Depends(get_db)):
    p = db.get(Project, pid)
    if not p:
        raise HTTPException(404, "project_not_found")
    out = project_brief(db, p)
    out["work_hours"], out["quiet_hours"], out["progress_pct"] = p.work_hours, p.quiet_hours, p.progress_pct
    # the developer named in public is the current owner only; an organisation that left is not named
    today = date.today()
    part = db.scalars(
        select(Participation).where(
            Participation.project_id == pid,
            Participation.role == "owner",
            (Participation.end.is_(None)) | (Participation.end >= today),
        )
    ).first()
    org = db.get(Organisation, part.org_id) if part else None
    out["owner"] = {"name": org.name, "is_sample": org.is_sample} if org else None
    out["communes_detail"] = [
        {"pcode": c.pcode, "name": c.name, "tree_cover_pct": c.tree_cover_pct, "reserve": c.reserve}
        for c in (db.get(Commune, pc.commune) for pc in p.communes)
        if c
    ]
    # a candidate also shows the regional plan that lists it (plan 417 in Da Nang), first
    plans = (
        db.scalars(
            select(Document).where(
                Document.project_id.is_(None),
                Document.region == p.region,
                Document.kind == "plan",
                Document.visibility == "public",
            )
        )
        if p.stage == "candidate"
        else []
    )
    own = db.scalars(
        select(Document)
        .where(Document.project_id == pid, Document.visibility == "public")
        .order_by(Document.updated.desc())
    )
    out["documents"] = [document_out(d) for d in [*plans, *own]]
    # what was heard this week: confirmed or under review, never exact points
    week = datetime.now(UTC) - timedelta(days=7)
    heard = []
    for ev in db.scalars(select(Event).where(Event.project_id == pid).order_by(Event.start.desc())):
        if aware(ev.start) < week or ev.status == "false_alarm":
            continue
        heard.append(
            {
                "code": ev.code,
                "label": ev.label,
                "start": aware(ev.start).isoformat(),
                "state": "confirmed" if ev.step >= 5 or ev.status == "closed" else "checking",
                "is_demo": ev.is_demo,
            }
        )
    out["heard"] = heard[:6]
    out["recorders"] = db.scalar(select(func.count()).select_from(Station).where(Station.project_id == pid))
    out["reports"] = [
        {"code": r.code, "title": r.title, "status": r.status, "category": r.category}
        for r in db.scalars(select(Report).where(Report.project_id == pid).order_by(Report.created_at.desc()))
    ]
    return out


def document_out(d: Document) -> dict:
    return {
        "id": d.id,
        "project_id": d.project_id,
        "title": d.title,
        "kind": d.kind,
        "fmt": d.fmt,
        "size_mb": d.size_mb,
        "pages": d.pages,
        "version": d.version,
        "visibility": d.visibility,
        "status": d.status,
        "updated": d.updated.isoformat(),
        "url": d.url,
        "summary": d.summary,
        "comments_close": d.comments_close.isoformat() if d.comments_close else None,
        "schedule": d.schedule,
        "comments": d.comments,
        "answered": d.answered,
        "is_sample": d.is_sample,
    }


@router.get("/documents")
def documents(region: str = "da-nang", db: Session = Depends(get_db)):
    q = select(Document).where(Document.region == region, Document.visibility == "public")
    return [document_out(d) for d in db.scalars(q.order_by(Document.updated.desc()))]


@router.get("/public/log")
def public_log(limit: int = 30, db: Session = Depends(get_db)):
    q = (
        select(AuditEntry)
        .where(AuditEntry.public.is_(True))
        .order_by(AuditEntry.seq.desc())
        .limit(min(limit, 100))
    )
    # actor ids are replaced by role codes: personal details never reach the public log
    from ...models import Person

    out = []
    for a in db.scalars(q):
        actor = db.get(Person, a.actor)
        out.append(
            {
                "seq": a.seq,
                "at": a.at.isoformat(),
                "action": a.action,
                "object_type": a.object_type,
                "object_id": a.object_id if a.object_type != "event" else None,
                "data": {k: v for k, v in a.data.items() if k not in {"reason"}},
                "decided_by": actor.role if actor else "system",
                "hash": a.hash,
            }
        )
    return out
