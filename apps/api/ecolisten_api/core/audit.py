"""Append-only, hash-chained audit log.

Each hash covers the previous hash and the entry's codes and values.
"""

import hashlib
import json
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import AuditEntry

GENESIS = "0" * 64


def _digest(
    prev_hash: str, at: datetime, actor: str, action: str, otype: str, oid: str, data: dict, public: bool
):
    body = json.dumps(
        {
            "at": at.astimezone(UTC).isoformat(timespec="microseconds"),
            "actor": actor,
            "action": action,
            "object": f"{otype}:{oid}",
            "data": data,
            "public": public,
        },
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
    )
    return hashlib.sha256((prev_hash + body).encode()).hexdigest()


def append(
    db: Session,
    actor: str,
    action: str,
    object_type: str,
    object_id: str,
    data: dict | None = None,
    public: bool = False,
    at: datetime | None = None,
) -> AuditEntry:
    data = data or {}
    at = at or datetime.now(UTC)
    last = db.scalars(select(AuditEntry).order_by(AuditEntry.seq.desc()).limit(1)).first()
    prev = last.hash if last else GENESIS
    entry = AuditEntry(
        at=at,
        actor=actor,
        action=action,
        object_type=object_type,
        object_id=object_id,
        data=data,
        public=public,
        prev_hash=prev,
        hash=_digest(prev, at, actor, action, object_type, object_id, data, public),
    )
    db.add(entry)
    db.flush()
    return entry


def verify(db: Session) -> int | None:
    """Return the seq of the first entry whose hash does not match, or None if the chain is intact."""
    prev = GENESIS
    for e in db.scalars(select(AuditEntry).order_by(AuditEntry.seq)):
        at = e.at if e.at.tzinfo else e.at.replace(tzinfo=UTC)
        expected = _digest(prev, at, e.actor, e.action, e.object_type, e.object_id, e.data, e.public)
        if e.prev_hash != prev or e.hash != expected:
            return e.seq
        prev = e.hash
    return None
