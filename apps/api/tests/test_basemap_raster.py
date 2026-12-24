"""P0-42: Vietmap's vector tiles are encoded for its own SDK, so plain MapLibre draws only the background.
The public tile key serves the raster style (maps/styles/tm/tiles.json, PNG @2x tiles), which MapLibre
draws. The checks use the code default, not a VIETMAP_STYLE_URL that a local .env may set."""

import json

import pytest

from ecolisten_api.config import Settings
from ecolisten_api.modules.basemap import router as bm

KEY = "K-TILE-456"
RASTER_STYLE = json.dumps(
    {
        "version": 8,
        "sources": {
            "raster_vm": {
                "type": "raster",
                "tiles": [f"https://maps.vietmap.vn/maps/tiles/tm/{{z}}/{{x}}/{{y}}@2x.png?apikey={KEY}"],
                "tileSize": 256,
                "attribution": "@2025 Vietmap",
            }
        },
        "layers": [{"id": "layer_raster_vm", "type": "raster", "source": "raster_vm"}],
    }
)
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
DEFAULT_STYLE = Settings.model_fields["vietmap_style_url"].default


@pytest.fixture()
def raster(monkeypatch):
    settings = Settings(vietmap_api_key=KEY, vietmap_style_url=DEFAULT_STYLE)
    monkeypatch.setattr(bm, "get_settings", lambda: settings)
    monkeypatch.setattr(bm, "_probe", {})
    asked: list[str] = []

    async def fake_fetch(url):
        asked.append(url)
        if "/maps/styles/tm/tiles.json" in url:
            return RASTER_STYLE.encode(), "application/json"
        if "/maps/tiles/tm/" in url:
            # Vietmap sends PNG tiles without a Content-Type header
            return PNG, "application/octet-stream"
        raise AssertionError(f"unexpected upstream call {url}")

    monkeypatch.setattr(bm, "fetch", fake_fetch)
    return asked


def test_default_vietmap_style_is_the_raster_one():
    assert "/maps/styles/tm/tiles.json" in DEFAULT_STYLE


def test_raster_style_is_served_through_the_proxy(client, raster):
    out = client.get("/api/basemap/style.json")
    st = out.json()
    assert KEY not in out.text and "openfreemap" not in out.text
    src = st["sources"]["raster_vm"]
    assert src["type"] == "raster"
    assert src["tiles"][0].startswith("/api/basemap/proxy?u=") and "%402x.png" in src["tiles"][0]
    assert "ecolisten:provider" not in (st.get("metadata") or {})
    probes = [u for u in raster if "/maps/tiles/tm/" in u]
    assert len(probes) == 1 and probes[0].endswith(f"apikey={KEY}")


def test_png_tile_without_content_type_is_sent_as_an_image(client, raster):
    u = "https://maps.vietmap.vn/maps/tiles/tm/10/818/465@2x.png"
    r = client.get("/api/basemap/proxy", params={"u": u})
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert r.content == PNG and KEY not in r.text
