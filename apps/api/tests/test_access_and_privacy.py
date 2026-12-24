from datetime import date

from conftest import as_

from ecolisten_api.models import Person
from ecolisten_api.modules.identity.service import visible_projects
from ecolisten_api.modules.sites.public import generalise


def test_seed_matches_team_data(client):
    projects = client.get("/api/projects?region=da-nang").json()
    real = [p for p in projects if not p["is_sample"]]
    stage = lambda s: [p for p in real if p["stage"] == s]  # noqa: E731
    assert len(stage("operating")) == 22 and len(stage("building")) == 7
    cand = client.get("/api/corp/sample-energy/all/all/decisions", cookies={"persona": "minh-tran"}).json()
    assert len(cand["candidates"]) == 13
    assert sum(c["capacity_mw"] for c in cand["candidates"]) == 211
    advice = [c["advice"] for c in cand["candidates"]]
    assert (
        advice.count("avoid_first") == 7 and advice.count("survey_more") == 6 and "may_proceed" not in advice
    )


def test_every_plant_has_location_precision_and_source(client):
    for p in client.get("/api/projects").json():
        assert p["location_precision"] in {"site", "approximate", "estimated", "commune"}
        assert p["location_source"]


def test_public_grid_rounds_to_point_one_degree():
    assert generalise(108.1069, 15.0389) == (108.1, 15.0)
    assert generalise(107.96, 15.46) == (108.0, 15.5)


def test_public_map_hides_recorders_and_unconfirmed(client):
    m = client.get("/api/map?region=da-nang").json()
    text = str(m)
    assert "D-01" not in text and "B-02" not in text and "MIC-LAPTOP" not in text
    assert len(m["species_areas"]) == 1  # only the confirmed, delayed gibbon detection
    cell = m["species_areas"][0]["cell"]
    assert cell["lon"] == round(cell["lon"], 1) and cell["lat"] == round(cell["lat"], 1)


def test_company_that_left_a_project_loses_access(db):
    minh = db.get(Person, "minh-tran")
    ids = {p.id for p in visible_projects(db, minh, "sample-energy", date.today())}
    assert "tra-linh-3" not in ids and "a-vuong-5" in ids
    assert "tra-linh-3" in {p.id for p in visible_projects(db, minh, "sample-energy", date(2025, 3, 1))}


def test_consultant_in_one_org_sees_only_own_roles(db):
    huy = db.get(Person, "huy-pham")
    ids = {p.id for p in visible_projects(db, huy, "sample-forest")}
    assert ids == {"a-vuong-5", "song-tranh-5", "dak-mi-6"}
    assert visible_projects(db, huy, "sample-energy") == []


def test_group_owner_scope_includes_subsidiary_only_through_group(db):
    minh = db.get(Person, "minh-tran")
    assert "dak-mi-6" not in {p.id for p in visible_projects(db, minh, "sample-energy")}


def test_project_in_two_communes_listed_in_both(client):
    p = client.get("/api/projects/a-vuong-4").json()
    assert len(p["communes"]) == 2


def test_url_scope_is_checked_on_the_server(client):
    as_(client, "minh-tran")
    assert client.get("/api/corp/sample-energy/all/a-vuong-5/detail").status_code == 200
    assert client.get("/api/corp/sample-energy/all/dak-mi-6/detail").status_code == 403
    assert client.get("/api/corp/sample-forest/all/all/portfolio").status_code == 403


def test_public_report_never_returns_reporter(client):
    r = client.post(
        "/api/reports",
        json={
            "category": "noise",
            "title": "Noise at night",
            "text": "Loud trucks",
            "place": "Near the bridge",
            "reporter_name": "Nguyen Van A",
            "reporter_contact": "0900000000",
            "project_id": "a-vuong-5",
        },
    )
    seen = client.get(f"/api/reports/{r.json()['lookup_code']}")
    assert seen.status_code == 200
    body = str(seen.json())
    assert "Nguyen Van A" not in body and "0900000000" not in body
    as_(client, "minh-tran")
    assert "Nguyen Van A" not in str(client.get("/api/corp/sample-energy/all/all/reports").json())


def test_developer_cannot_close_own_report_but_moderator_can(client):
    as_(client, "minh-tran")
    assert client.post("/api/reports/EL-026/actions", json={"action": "close"}).status_code == 403
    as_(client, "ha-le")
    assert client.post("/api/reports/EL-026/actions", json={"action": "close"}).json()["status"] == "closed"
    as_(client, None)
    reopened = client.post("/api/reports/EL-026-H7QK/actions", json={"action": "reopen"})
    assert reopened.json()["status"] == "reopened"


def test_basemap_never_leaks_the_key(client, monkeypatch):
    from ecolisten_api.modules.basemap import router as bm

    style = (
        '{"version":8,"sources":{"v":{"type":"vector","tiles":["https://maps.vietmap.vn/tm/{z}/{x}/{y}.pbf'
        '?apikey=TEST-SECRET-KEY-123"]}},"sprite":"https://maps.vietmap.vn/sprite?apikey=TEST-SECRET-KEY-123",'
        '"layers":[]}'
    )

    async def fake_fetch(url):
        return style.encode(), "application/json"

    monkeypatch.setattr(bm, "fetch", fake_fetch)
    out = client.get("/api/basemap/style.json")
    assert out.status_code == 200 and "TEST-SECRET-KEY-123" not in out.text
    assert "/api/basemap/proxy?u=" in out.text
    assert client.get("/api/basemap/proxy", params={"u": "https://evil.example/x"}).status_code == 400


def test_basemap_without_key_uses_the_open_map_then_offline(client, monkeypatch):
    import httpx

    from ecolisten_api.config import Settings
    from ecolisten_api.modules.basemap import router as bm

    settings = Settings(vietmap_api_key="")
    monkeypatch.setattr(bm, "get_settings", lambda: settings)
    open_style = (
        '{"version":8,"sources":{"openmaptiles":{"type":"vector",'
        '"url":"https://tiles.openfreemap.org/planet"}},"layers":[]}'
    )
    asked = []

    async def online(url):
        asked.append(url)
        return open_style.encode(), "application/json"

    monkeypatch.setattr(bm, "fetch", online)
    out = client.get("/api/basemap/style.json").json()
    assert asked == [settings.open_basemap_style_url] and "openfreemap.org" in asked[0]
    assert out["metadata"]["ecolisten:provider"] == "openfreemap"
    assert "ecolisten:fallback" not in out["metadata"]

    async def offline(url):
        raise httpx.ConnectError("no network")

    monkeypatch.setattr(bm, "fetch", offline)
    assert client.get("/api/basemap/style.json").json()["metadata"]["ecolisten:fallback"] is True


def test_public_project_names_the_current_owner_only(client):
    p = client.get("/api/projects/a-vuong-5").json()
    assert p["owner"] == {"name": "Sample Energy Co.", "is_sample": True}
    # Sample Energy Co. left Trà Linh 3 in 2025: it is no longer named as the owner
    assert client.get("/api/projects/tra-linh-3").json()["owner"] is None


def test_developer_replies_only_on_reports_of_projects_in_scope(client):
    # sample-build works only on a-vuong-5; EL-024 belongs to nuoc-buou
    as_(client, "lan-nguyen")
    assert client.post("/api/reports/EL-024/messages", json={"text": "We fixed it"}).status_code == 403
    as_(client, None)
    assert client.get("/api/reports/EL-024-P9DK").json()["status"] == "reopened"
    as_(client, "lan-nguyen")
    reply = client.post("/api/reports/EL-025/messages", json={"text": "Work stops at 17:00"})
    assert reply.status_code == 200
    as_(client, "minh-tran")
    assert client.post("/api/reports/EL-028/messages", json={"text": "Answer to follow"}).status_code == 200


def test_candidate_page_links_the_plan_that_lists_it(client):
    docs = client.get("/api/projects/song-tranh-1a").json()["documents"]
    assert [d["id"] for d in docs if d["kind"] == "plan"] == ["plan-417"]
    assert docs[0]["url"].startswith("https://cttdt.danangportal.gov.vn/") and not docs[0]["is_sample"]
    # a plant under construction is not a plan 417 candidate
    assert "plan-417" not in {d["id"] for d in client.get("/api/projects/a-vuong-5").json()["documents"]}
