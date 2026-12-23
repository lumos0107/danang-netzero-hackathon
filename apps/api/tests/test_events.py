from conftest import as_

from ecolisten_api.core import audit
from ecolisten_api.models import AuditEntry


def new_event(client):
    r = client.post("/api/events/sample", json={})
    assert r.status_code == 201
    return r.json()


def act(client, code, action, **kw):
    return client.post(f"/api/events/{code}/actions", json={"action": action, **kw})


def test_steps_1_to_3_are_automatic_and_stop_at_review(client):
    ev = new_event(client)
    assert ev["step"] == 4 and ev["status"] == "open" and ev["next_actor"] == "moderator"
    assert [h["action"] for h in ev["history"]] == ["event.recorded", "event.listened", "event.merged"]
    assert ev["detector"] == "loudness_threshold" and ev["confidence"] is None and ev["is_demo"]


def test_step_4_needs_a_person_with_the_right_role(client):
    ev = new_event(client)
    assert act(as_(client, None), ev["code"], "confirm").status_code == 401
    assert act(as_(client, "minh-tran"), ev["code"], "confirm").status_code == 403  # developer
    assert act(as_(client, "ha-le"), ev["code"], "send_alert").status_code == 409  # cannot skip step 4


def test_full_path_1_to_7_locks_the_log(client):
    ev = new_event(client)
    c = as_(client, "ha-le")
    assert act(c, ev["code"], "confirm").json()["step"] == 5
    assert act(c, ev["code"], "send_alert").json()["step"] == 6
    as_(client, "tuan-ho")
    assert act(client, ev["code"], "field_result", result="confirmed").json()["step"] == 7
    as_(client, "ha-le")
    done = act(client, ev["code"], "close").json()
    assert done["status"] == "closed" and done["progress"] == 100 and done["chain_ok"]
    assert done["history"][-1]["action"] == "event.log_locked"
    assert act(client, ev["code"], "confirm").status_code == 409


def test_false_alarm_is_closed_and_kept(client):
    ev = new_event(client)
    out = act(as_(client, "ha-le"), ev["code"], "false_alarm", reason="door slam").json()
    assert out["status"] == "false_alarm"
    assert client.get(f"/api/events/{ev['code']}").status_code == 200  # kept for training


def test_unclear_field_check_returns_to_step_4(client):
    ev = new_event(client)
    act(as_(client, "ha-le"), ev["code"], "confirm")
    act(client, ev["code"], "send_alert")
    out = act(as_(client, "tuan-ho"), ev["code"], "field_result", result="unclear").json()
    assert out["step"] == 4 and out["status"] == "open"


def test_tampering_breaks_the_hash_chain(client, db):
    new_event(client)
    assert audit.verify(db) is None
    row = db.query(AuditEntry).order_by(AuditEntry.seq).first()
    row.data = {"edited": True}
    db.commit()
    assert audit.verify(db) == row.seq


def test_history_names_the_person_not_the_persona_id(client):
    ev = new_event(client)
    done = act(as_(client, "ha-le"), ev["code"], "confirm").json()
    entry = [h for h in done["history"] if h["action"] == "event.confirm"][-1]
    assert entry["actor"] == "ha-le" and entry["actor_name"] == "Ha Le"
    assert done["history"][0]["actor_name"] is None  # system steps have no person
