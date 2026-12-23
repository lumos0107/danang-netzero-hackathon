from datetime import UTC, datetime, timedelta

import numpy as np
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...core import audit
from ...db import get_db
from ...models import Event, Person, Report, Station
from ..identity.service import require_person
from . import service

router = APIRouter(prefix="/api/events", tags=["events"])


def event_out(db: Session, ev: Event, with_history: bool = False) -> dict:
    st = db.get(Station, ev.station_id)
    out = {
        "code": ev.code,
        "id": str(ev.id),
        "region": ev.region,
        "station": ev.station_id,
        "station_place": st.place if st else None,
        "project_id": ev.project_id,
        "label": ev.label,
        "detector": ev.detector,
        "score": round(ev.score, 2),
        "confidence": None if ev.confidence is None else round(ev.confidence, 2),
        "noise_db": round(ev.noise_db, 1),
        "peak_dbfs": round(ev.peak_dbfs, 1),
        "windows": ev.windows,
        "start": ev.start.isoformat(),
        "end": ev.end.isoformat(),
        "step": ev.step,
        "status": ev.status,
        "progress": service.progress(ev),
        "next_actor": service.NEXT_ACTOR.get(ev.step) if ev.status == "open" else None,
        "allowed_actions": sorted(service.ACTIONS.get(ev.step, {})) if ev.status == "open" else [],
        "source": ev.source,
        "is_demo": ev.is_demo,
        "public_after": ev.public_after.isoformat() if ev.public_after else None,
        "linked_reports": list(db.scalars(select(Report.code).where(Report.linked_event == ev.code))),
    }
    if with_history:

        def name(actor: str) -> str | None:
            person = db.get(Person, actor)
            return person.name if person else None

        out["history"] = [
            {
                "seq": a.seq,
                "at": a.at.isoformat(),
                "actor": a.actor,
                "actor_name": name(a.actor),
                "action": a.action,
                "data": a.data,
                "hash": a.hash,
            }
            for a in service.history(db, ev)
        ]
        out["chain_ok"] = audit.verify(db) is None
    return out


def get_event(db: Session, code: str) -> Event:
    ev = db.scalars(select(Event).where(Event.code == code)).first()
    if not ev:
        raise HTTPException(404, "event_not_found")
    return ev


@router.get("")
def list_events(
    region: str | None = None, status: str | None = None, limit: int = 50, db: Session = Depends(get_db)
):
    q = select(Event).order_by(Event.created_at.desc()).limit(min(limit, 200))
    if region:
        q = q.where(Event.region == region)
    if status:
        q = q.where(Event.status == status)
    return [event_out(db, e) for e in db.scalars(q)]


@router.get("/{code}")
def read_event(code: str, db: Session = Depends(get_db)):
    return event_out(db, get_event(db, code), with_history=True)


class SampleIn(BaseModel):
    region: str = "da-nang"
    station_id: str = "MIC-LAPTOP"


@router.post("/sample", status_code=201)
def sample_event(body: SampleIn, db: Session = Depends(get_db)):
    """Fallback for a noisy hall: a synthetic loud sound goes through steps 1-3 like a real one."""
    from ..detectors.loudness import analyse

    rng = np.random.default_rng()
    w = rng.normal(0, 0.003, 16000)
    w[8000:8400] += np.hanning(400) * 0.6
    res = analyse(w, 16000, 0, -100)
    st = db.get(Station, body.station_id)
    if not st:
        raise HTTPException(404, "station_not_found")
    now = datetime.now(UTC)
    ev = service.create_detected(
        db,
        region=body.region,
        station_id=st.id,
        project_id=st.project_id,
        label="loud_sound",
        detector="loudness_threshold",
        score=res.impulsiveness_db,
        confidence=None,
        noise_db=res.noise_db,
        peak_dbfs=res.peak_dbfs,
        start=now - timedelta(seconds=1),
        end=now,
        source="sample",
    )
    db.commit()
    return event_out(db, ev, with_history=True)


class ActionIn(BaseModel):
    action: str
    reason: str = ""
    result: str | None = None


@router.post("/{code}/actions")
def act(code: str, body: ActionIn, person: Person = Depends(require_person), db: Session = Depends(get_db)):
    ev = get_event(db, code)
    try:
        service.act(db, ev, person, body.action, body.reason, body.result)
    except service.TransitionError as e:
        db.rollback()
        raise HTTPException(e.status, e.code) from e
    db.commit()
    return event_out(db, ev, with_history=True)
