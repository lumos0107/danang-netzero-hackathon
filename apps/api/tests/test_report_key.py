"""P0-28: report codes count up, so the resident follows a report with the code plus a random key."""

import re

from conftest import as_

ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # no 0/O or 1/I/L, so a key read aloud is not misheard
EL26 = "EL-026-H7QK"  # sample report offered on the check page


def send(client, **kw):
    body = {
        "region": "da-nang",
        "project_id": "a-vuong-5",
        "category": "noise",
        "title": "Noise after 18:00",
        "text": "Machinery again near the forest edge.",
        "place": "Forest edge",
    }
    r = as_(client, None).post("/api/reports", json=body | kw)
    assert r.status_code == 201
    return r.json()


def test_new_report_gets_a_random_lookup_code(client):
    sent = [send(client) for _ in range(3)]
    for s in sent:
        assert re.fullmatch(rf"EL-\d{{3}}-[{ALPHABET}]{{4}}", s["lookup_code"])
        assert s["lookup_code"].startswith(s["code"] + "-")
    assert len({s["lookup_code"][-4:] for s in sent}) > 1
    opened = client.get(f"/api/reports/{sent[0]['lookup_code'].lower()}")
    assert opened.status_code == 200 and opened.json()["lookup_code"] == sent[0]["lookup_code"]


def test_code_alone_or_a_wrong_key_opens_nothing(client):
    # only the resident who holds the key confirms a fix; the developer cannot do it for them
    minh = as_(client, "minh-tran").post("/api/reports/EL-026/actions", json={"action": "fixed_confirmed"})
    assert minh.status_code == 403
    as_(client, None)
    for code in ("EL-026", "EL-026-AAAA", "EL-026-H7Q", "EL-025-H7QK"):
        assert client.get(f"/api/reports/{code}").status_code == 404
        assert client.post(f"/api/reports/{code}/messages", json={"text": "guess"}).status_code == 404
        confirm = client.post(f"/api/reports/{code}/actions", json={"action": "fixed_confirmed"})
        assert confirm.status_code == 404
    r = client.get(f"/api/reports/{EL26}").json()
    assert r["code"] == "EL-026" and "guess" not in str(r["messages"])

    as_(client, "ha-le").post("/api/reports/EL-026/actions", json={"action": "close"})
    as_(client, None)
    assert client.post("/api/reports/EL-026/actions", json={"action": "reopen"}).status_code == 404
    assert client.get(f"/api/reports/{EL26}").json()["status"] == "closed"
    reopened = client.post(f"/api/reports/{EL26}/actions", json={"action": "reopen"})
    assert reopened.json()["status"] == "reopened"
    reply = client.post(f"/api/reports/{EL26}/messages", json={"text": "Still loud tonight"})
    assert reply.status_code == 200 and reply.json()["messages"][-1]["author_kind"] == "resident"


def test_the_key_is_never_shown_to_staff_companies_or_the_public(client):
    seen = [
        as_(client, None).get("/api/map", params={"region": "da-nang"}).text,
        client.get("/api/projects/a-vuong-5").text,
        client.get("/api/public/log").text,
        as_(client, "ha-le").get("/api/reports", params={"region": "da-nang"}).text,
        client.get("/api/reports/EL-026/review").text,
        client.get("/api/reports/EL-026").text,
        client.post("/api/reports/EL-026/messages", json={"text": "Checked"}).text,
        as_(client, "minh-tran").get("/api/corp/sample-energy/all/all/reports").text,
        client.post("/api/reports/EL-026/messages", json={"text": "Night shift stopped"}).text,
    ]
    for text in seen:
        assert "H7QK" not in text and "lookup_code" not in text
    # staff open a report by its plain code; a company only for projects it takes part in now
    assert as_(client, "ha-le").get("/api/reports/EL-026").status_code == 200
    assert as_(client, "minh-tran").get("/api/reports/EL-026").status_code == 200
    assert as_(client, "lan-nguyen").get("/api/reports/EL-024").status_code == 404
