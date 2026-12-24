"""P0-29: a Vietmap key can load the style while its plan refuses tiles; the map must not go blank."""

import json

import pytest
from fastapi import HTTPException

from ecolisten_api.config import Settings
from ecolisten_api.modules.basemap import router as bm

KEY = "K-SECRET-123"
VIETMAP_STYLE = json.dumps(
    {
        "version": 8,
        "sources": {
            "openmaptiles": {
                "type": "vector",
                "tiles": [f"https://maps.vietmap.vn/maps/tiles/vlc-1/{{z}}/{{x}}/{{y}}.pbf?apikey={KEY}"],
            }
        },
        "sprite": "https://maps.vietmap.vn/maps/styles/tm/sprite",
        "layers": [],
    }
)
OPEN_STYLE = '{"version":8,"sources":{"openmaptiles":{"type":"vector","url":"https://tiles.openfreemap.org/planet"}},"layers":[]}'


@pytest.fixture()
def vietmap(monkeypatch):
    # these checks use the vector style; P0-42 made the raster style the default
    settings = Settings(
        vietmap_api_key=KEY, vietmap_style_url="https://maps.vietmap.vn/maps/styles/tm/style.json?apikey={key}"
    )
    monkeypatch.setattr(bm, "get_settings", lambda: settings)
    monkeypatch.setattr(bm, "_probe", {})
    asked: list[str] = []
    state = {"tiles": "refused"}

    async def fake_fetch(url):
        asked.append(url)
        if "/styles/tm/style.json" in url:
            return VIETMAP_STYLE.encode(), "application/json"
        if "openfreemap.org" in url:
            return OPEN_STYLE.encode(), "application/json"
        if "/maps/tiles/" in url and state["tiles"] == "refused":
            # Vietmap answers 423 "Your request is limited"; fetch turns any non-200 into a 502
            raise HTTPException(502, "basemap_upstream_error")
        if url.split("?")[0].endswith((".json", ".pbf")):
            return b'{"ok": true}', "application/json"
        return b"\x89PNG", "image/png"

    monkeypatch.setattr(bm, "fetch", fake_fetch)
    return asked, state


def test_refused_tiles_fall_back_to_the_open_map(client, vietmap):
    asked, _ = vietmap
    out = client.get("/api/basemap/style.json")
    meta = out.json()["metadata"]
    assert meta["ecolisten:provider"] == "openfreemap" and meta["ecolisten:vietmap"] == "tiles_refused"
    assert KEY not in out.text
    probes = [u for u in asked if "/maps/tiles/" in u]
    assert len(probes) == 1 and f"apikey={KEY}" in probes[0] and "{z}" not in probes[0]
    client.get("/api/basemap/style.json")  # the answer is remembered: Vietmap is not asked every time
    assert len([u for u in asked if "/maps/tiles/" in u]) == 1


def test_served_tiles_keep_vietmap(client, vietmap):
    _, state = vietmap
    state["tiles"] = "served"
    out = client.get("/api/basemap/style.json")
    st = out.json()
    assert KEY not in out.text and "openfreemap" not in out.text
    assert st["sources"]["openmaptiles"]["tiles"][0].startswith("/api/basemap/proxy?u=")
    assert "ecolisten:provider" not in (st.get("metadata") or {})


def test_sprite_suffix_goes_inside_the_proxied_url(client, vietmap):
    asked, _ = vietmap
    u = "https://maps.vietmap.vn/maps/styles/tm/sprite"
    for suffix, kind in ((".json", "json"), (".png", "png"), ("@2x.json", "json"), ("@2x.png", "png")):
        r = client.get(f"/api/basemap/proxy{suffix}", params={"u": u})
        assert r.status_code == 200 and kind in r.headers["content-type"]
        assert asked[-1].startswith(f"{u}{suffix}?") and asked[-1].endswith(f"apikey={KEY}")
    assert client.get("/api/basemap/proxy.exe", params={"u": u}).status_code == 404
    evil = client.get("/api/basemap/proxy.json", params={"u": "https://evil.example/sprite"})
    assert evil.status_code == 400
