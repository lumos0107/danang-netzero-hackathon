"""P0-44: Vietmap covers Southeast Asia only; its tiles over Jeju are empty. The base map follows the
region's config: Da Nang draws Vietmap, Jeju draws OpenStreetMap through OpenFreeMap."""

import json

import pytest

from ecolisten_api.config import Settings
from ecolisten_api.modules.basemap import router as bm

KEY = "K-TILE-789"
RASTER_STYLE = json.dumps(
    {
        "version": 8,
        "sources": {
            "raster_vm": {
                "type": "raster",
                "tiles": [f"https://maps.vietmap.vn/maps/tiles/tm/{{z}}/{{x}}/{{y}}@2x.png?apikey={KEY}"],
            }
        },
        "layers": [],
    }
)
OPEN_STYLE = json.dumps({"version": 8, "sources": {}, "layers": []})


@pytest.fixture()
def upstream(monkeypatch):
    default_style = Settings.model_fields["vietmap_style_url"].default
    settings = Settings(vietmap_api_key=KEY, vietmap_style_url=default_style)
    monkeypatch.setattr(bm, "get_settings", lambda: settings)
    monkeypatch.setattr(bm, "_probe", {})
    asked: list[str] = []

    async def fake_fetch(url):
        asked.append(url)
        if "/maps/styles/tm/tiles.json" in url:
            return RASTER_STYLE.encode(), "application/json"
        if "/maps/tiles/" in url:
            return b"\x89PNG\r\n\x1a\n", "application/octet-stream"
        if "openfreemap.org" in url:
            return OPEN_STYLE.encode(), "application/json"
        raise AssertionError(f"unexpected upstream call {url}")

    monkeypatch.setattr(bm, "fetch", fake_fetch)
    return asked


def test_jeju_draws_the_open_map_without_asking_vietmap(client, upstream):
    out = client.get("/api/basemap/style.json", params={"region": "jeju"})
    assert out.status_code == 200
    assert out.json()["metadata"]["ecolisten:provider"] == "openfreemap"
    assert KEY not in out.text
    assert not [u for u in upstream if "vietmap.vn" in u]


def test_da_nang_draws_vietmap(client, upstream):
    out = client.get("/api/basemap/style.json", params={"region": "da-nang"})
    st = out.json()
    assert "ecolisten:provider" not in (st.get("metadata") or {})
    assert st["sources"]["raster_vm"]["type"] == "raster" and KEY not in out.text


def test_no_region_keeps_vietmap(client, upstream):
    st = client.get("/api/basemap/style.json").json()
    assert "raster_vm" in st["sources"]


@pytest.mark.parametrize("region", ["seoul", "../regions/jeju", "JEJU"])
def test_unknown_region_is_refused(client, upstream, region):
    assert client.get("/api/basemap/style.json", params={"region": region}).status_code == 404
