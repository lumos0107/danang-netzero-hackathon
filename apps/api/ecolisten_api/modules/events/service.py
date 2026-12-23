"""Seven-step event life cycle (architecture doc, 'Event processing screen').

1 record -> 2 listen -> 3 merge -> 4 human review -> 5 alert -> 6 field check -> 7 close.
Steps 1-3 run automatically. From step 4 an event moves only when a person acts.
"""

from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...core import audit
from ...models import AuditEntry, Event, Person, aware

STEPS = ["record", "listen", "merge", "review", "alert", "field_check", "close"]
NEXT_ACTOR = {4: "moderator", 5: "moderator", 6: "ranger", 7: "moderator"}
PUBLIC_DELAY = timedelta(hours=72)

# step -> allowed actions -> roles that may do them
ACTIONS: dict[int, dict[str, set[str]]] = {
    4: {"confirm": {"moderator"}, "false_alarm": {"moderator"}, "more_evidence": {"moderator"}},
    5: {"send_alert": {"moderator"}},
    6: {"field_result": {"ranger", "moderator"}},
    7: {"close": {"moderator"}},
}
FIELD_RESULTS = {"confirmed", "not_found", "unclear"}


class TransitionError(Exception):
    def __init__(self, code: str, status: int = 409):
        super().__init__(code)
        self.code, self.status = code, status


def next_code(db: Session) -> str:
    n = db.scalar(select(func.count(Event.id))) or 0
    return f"AL-{140 + n + 1:04d}"


def create_detected(
    db: Session,
    *,
    region: str,
    station_id: str,
    project_id: str | None,
    label: str,
    detector: str,
    score: float,
    confidence: float | None,
    noise_db: float,
    peak_dbfs: float,
    start: datetime,
    end: datetime,
    source: str,
    windows: int = 1,
    is_demo: bool = True,
) -> Event:
    """A detection above threshold: record, listen and merge are logged automatically; stops at step 4."""
    ev = Event(
        code=next_code(db),
        region=region,
        station_id=station_id,
        project_id=project_id,
        label=label,
        detector=detector,
        score=score,
        confidence=confidence,
        noise_db=noise_db,
        peak_dbfs=peak_dbfs,
        windows=windows,
        start=start,
        end=end,
        source=source,
        is_demo=is_demo,
        step=4,
        status="open",
    )
    db.add(ev)
    db.flush()
    oid = str(ev.id)
    audit.append(
        db, "system", "event.recorded", "event", oid, {"station": station_id, "source": source}, at=start
    )
    audit.append(
        db,
        "system",
        "event.listened",
        "event",
        oid,
        {"detector": detector, "label": label, "score": round(score, 2), "noise_db": round(noise_db, 1)},
    )
    audit.append(db, "system", "event.merged", "event", oid, {"windows": windows})
    return ev


def extend(db: Session, ev: Event, end: datetime, score: float) -> Event:
    ev.end = max(aware(ev.end), end)
    ev.windows += 1
    ev.score = max(ev.score, score)
    audit.append(db, "system", "event.merged", "event", str(ev.id), {"windows": ev.windows})
    return ev


def act(
    db: Session, ev: Event, person: Person, action: str, reason: str = "", result: str | None = None
) -> Event:
    if ev.status != "open":
        raise TransitionError("event_locked")
    allowed = ACTIONS.get(ev.step, {})
    if action not in allowed:
        raise TransitionError("action_not_allowed_at_step")
    if person.role not in allowed[action]:
        raise TransitionError("role_not_allowed", 403)
    oid, data = str(ev.id), {"step": ev.step, "reason": reason[:500]}

    if action == "confirm":
        ev.step = 5
    elif action == "false_alarm":
        ev.status = "false_alarm"  # kept for training, never deleted
    elif action == "more_evidence":
        pass  # stays at step 4
    elif action == "send_alert":
        ev.public_after = datetime.now(UTC) + PUBLIC_DELAY
        ev.step = 6
    elif action == "field_result":
        if result not in FIELD_RESULTS:
            raise TransitionError("invalid_field_result", 422)
        data["result"] = result
        ev.step = 4 if result == "unclear" else 7
    elif action == "close":
        ev.status = "closed"

    public = action in {"send_alert", "close", "false_alarm"}
    audit.append(db, person.id, f"event.{action}", "event", oid, data, public=public)
    if ev.status != "open":
        audit.append(db, "system", "event.log_locked", "event", oid, {"status": ev.status})
    return ev


def progress(ev: Event) -> int:
    if ev.status != "open":
        return 100
    return round((ev.step - 1) / len(STEPS) * 100)


def history(db: Session, ev: Event) -> list[AuditEntry]:
    q = select(AuditEntry).where(AuditEntry.object_type == "event", AuditEntry.object_id == str(ev.id))
    return list(db.scalars(q.order_by(AuditEntry.seq)))
