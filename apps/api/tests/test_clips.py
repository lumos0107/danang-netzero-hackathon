"""P0-24: the sound behind an event can be played back at review, by staff only."""

import io

import numpy as np
import soundfile as sf
from conftest import as_
from sqlalchemy import func, select
from test_ingest import click, post, quiet

from ecolisten_api.models import EventClip
from ecolisten_api.modules.events import clips


def clip(client, code):
    return client.get(f"/api/events/{code}/clip")


def count(db):
    db.expire_all()
    return db.scalar(select(func.count()).select_from(EventClip))


def test_detected_chunk_is_kept_and_only_staff_can_listen(client):
    ev = post(client, click()).json()["event"]
    assert ev["clip"] == {"seconds": 1.0, "synthetic": False}
    for persona in ("ha-le", "tuan-ho"):  # moderator, ranger
        r = clip(as_(client, persona), ev["code"])
        assert r.status_code == 200
        assert r.headers["content-type"] == "audio/wav"
        assert "no-store" in r.headers["cache-control"]
        data, sr = sf.read(io.BytesIO(r.content))
        assert sr == 16000 and len(data) == 16000
    assert clip(as_(client, None), ev["code"]).status_code == 401
    for persona in ("minh-tran", "lan-nguyen", "quang-vo"):  # developers and the administrator
        r = clip(as_(client, persona), ev["code"])
        assert r.status_code == 403 and r.json()["detail"] == "role_not_allowed"


def test_quiet_chunk_keeps_no_sound(client, db):
    before = count(db)
    assert post(client, quiet()).json()["event"] is None
    assert count(db) == before


def test_merged_chunks_extend_the_clip_up_to_the_cap(client, monkeypatch):
    codes = {post(client, click()).json()["event"]["code"] for _ in range(2)}
    code = codes.pop()
    assert client.get(f"/api/events/{code}").json()["clip"] == {"seconds": 2.0, "synthetic": False}
    monkeypatch.setattr(clips, "MAX_SECONDS", 2)
    post(client, click())
    ev = client.get(f"/api/events/{code}").json()
    assert ev["windows"] == 3 and ev["clip"]["seconds"] == 2.0


def test_sample_and_seeded_events_carry_a_synthesised_clip(client):
    made = client.post("/api/events/sample", json={}).json()
    assert made["clip"]["synthetic"] is True
    seeded = [e for e in client.get("/api/events?limit=200").json() if e["code"] != made["code"]]
    assert seeded and all(e["clip"] == {"seconds": 12.0, "synthetic": True} for e in seeded)
    r = clip(as_(client, "ha-le"), "AL-0142")
    data, sr = sf.read(io.BytesIO(r.content))
    assert sr == 16000 and len(data) == 12 * 16000 and np.abs(data).max() > 0.1


def test_event_without_sound_says_so(client, db):
    ev = client.post("/api/events/sample", json={}).json()
    db.execute(EventClip.__table__.delete())
    db.commit()
    assert client.get(f"/api/events/{ev['code']}").json()["clip"] is None
    r = clip(as_(client, "ha-le"), ev["code"])
    assert r.status_code == 404 and r.json()["detail"] == "clip_not_found"
