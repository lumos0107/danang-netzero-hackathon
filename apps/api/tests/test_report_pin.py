"""P0-25: a resident can pin where the issue is; only reviewers ever see that point."""

from conftest import as_

PIN = (108.012345678, 15.501234567)  # inside the Da Nang map, away from every project


def report(client, **kw):
    body = {
        "region": "da-nang",
        "project_id": "a-vuong-5",
        "category": "noise",
        "title": "Noise after 18:00",
        "text": "Machinery again near the forest edge.",
        "place": "Forest edge",
    }
    return client.post("/api/reports", json=body | kw)


def test_pinned_point_is_kept_for_reviewers_only(client):
    r = report(as_(client, None), lon=PIN[0], lat=PIN[1])
    assert r.status_code == 201
    code = r.json()["code"]
    pinned = ("108.01235", "15.50123")
    own = client.get(f"/api/reports/{r.json()['lookup_code']}")
    assert own.status_code == 200
    public = [
        r.text,
        own.text,
        client.get("/api/map", params={"region": "da-nang"}).text,
        client.get("/api/projects/a-vuong-5").text,
        client.get("/api/public/log").text,
    ]
    for text in public:
        assert not any(p in text for p in pinned)
    reports = client.get("/api/map", params={"region": "da-nang"}).json()["reports"]
    on_map = [x for x in reports if x["code"] == code]
    project = client.get("/api/projects/a-vuong-5").json()
    assert on_map and (on_map[0]["lon"], on_map[0]["lat"]) == (project["lon"], project["lat"])

    review = as_(client, "ha-le").get(f"/api/reports/{code}/review").json()
    assert review["exact"] == {"lon": 108.01235, "lat": 15.50123}  # 5 decimals, about 1 m
    for persona in ("minh-tran", "tuan-ho"):
        assert as_(client, persona).get(f"/api/reports/{code}/review").status_code == 403


def test_pin_is_optional(client):
    r = report(client)
    assert r.status_code == 201
    review = as_(client, "ha-le").get(f"/api/reports/{r.json()['code']}/review").json()
    assert review["exact"] == {"lon": None, "lat": None}


def test_pin_must_be_whole_and_inside_the_region_map(client):
    half = report(client, lon=PIN[0])
    assert half.status_code == 422 and half.json()["detail"] == "location_incomplete"
    hanoi = report(client, lon=105.85, lat=21.03)
    assert hanoi.status_code == 422 and hanoi.json()["detail"] == "location_outside_region"
    assert report(client, lon=PIN[0], lat=95).status_code == 422
    assert report(client, region="nowhere", lon=PIN[0], lat=PIN[1]).status_code == 404
