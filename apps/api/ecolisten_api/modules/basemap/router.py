"""Vietmap base map through the API, so the key never reaches the browser.

/api/basemap/style.json fetches the Vietmap style with the key, then rewrites every Vietmap URL in it
to /api/basemap/proxy?u=<url without key>. The proxy re-adds the key and only talks to Vietmap hosts.
Without a key (or when Vietmap fails) the style is the open-source OpenFreeMap style (OpenStreetMap data,
no key); its tiles load straight from tiles.openfreemap.org. When that cannot be reached either, the style
is an offline fallback (land colour only) and the web draws its own layers on top.

A key can load the style while its plan refuses the tiles (Vietmap answers 423 "Your request is limited"),
which would leave the map blank. So one tile is asked for first; if it is refused the open map is served,
marked "ecolisten:vietmap": "tiles_refused". The answer is kept for PROBE_TTL seconds.
MapLibre adds .json/.png (and @2x) to the sprite URL path, so /proxy.json?u=... and friends exist too.
The default style is Vietmap's raster one (tm/tiles.json, PNG @2x): its vector tiles are encoded for the
Vietmap SDK, and MapLibre draws only their background. PNG tiles come without a Content-Type, so the
proxy names the image type from the first bytes.
"""

import json
import logging
import re
import time
from collections import OrderedDict
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit

import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import JSONResponse, Response

from ...config import get_settings, region_config

router = APIRouter(prefix="/api/basemap", tags=["basemap"])
log = logging.getLogger(__name__)
ALLOWED_HOSTS = {"maps.vietmap.vn"}
SPRITE_SUFFIXES = {".json", ".png", "@2x.json", "@2x.png"}
REGION_CODE = re.compile(r"[a-z][a-z-]{1,38}")
IMAGE_MAGIC =((b"\x89PNG\r\n\x1a\n", "image/png"), (b"\xff\xd8\xff", "image/jpeg"))
PROBE_TILE = {"z": "6", "x": "51", "y": "29"}  # covers central Viet Nam, Da Nang included
PROBE_TTL = 600.0
_probe: dict[str, tuple[float, bool]] = {}  # tile template -> (when asked, tiles served)
_cache: "OrderedDict[str, tuple[bytes, str]]" = OrderedDict()
CACHE_MAX = 3000

FALLBACK_STYLE = {
    "version": 8,
    "name": "EcoListen offline fallback",
    "sources": {},
    "layers": [{"id": "background", "type": "background", "paint": {"background-color": "#EEF2E8"}}],
}


def strip_key(url: str) -> str:
    parts = urlsplit(url)
    q = [
        (k, v)
        for k, v in parse_qsl(parts.query, keep_blank_values=True)
        if k.lower() not in ("apikey", "key")
    ]
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(q, safe="{}"), parts.fragment))


def add_key(url: str, key: str) -> str:
    parts = urlsplit(url)
    q = parse_qsl(parts.query, keep_blank_values=True) + [("apikey", key)]
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(q, safe="{}"), parts.fragment))


def rewrite(text: str, base: str) -> str:
    """Replace absolute Vietmap URLs (with or without key) by proxy URLs. Template braces are kept."""

    def sub(m: re.Match) -> str:
        clean = strip_key(m.group(0))
        return f"{base}/api/basemap/proxy?u=" + quote(clean, safe="{}")

    return re.sub(r"https://maps\.vietmap\.vn[^\"'\s]*", sub, text)


def scrub(text: str, key: str) -> str:
    return text.replace(key, "") if key else text


async def fetch(url: str) -> tuple[bytes, str]:
    if url in _cache:
        _cache.move_to_end(url)
        return _cache[url]
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(url)
    if r.status_code != 200:
        raise HTTPException(502, "basemap_upstream_error")
    item = (r.content, r.headers.get("content-type", "application/octet-stream"))
    _cache[url] = item
    if len(_cache) > CACHE_MAX:
        _cache.popitem(last=False)
    return item


async def open_or_offline_style(s, note: dict | None = None) -> JSONResponse:
    """OpenFreeMap style while there is no Vietmap key; the offline fallback when it cannot be reached."""
    if s.open_basemap_style_url:
        try:
            body, _ = await fetch(s.open_basemap_style_url)
            st = json.loads(body)
            meta = {**(st.get("metadata") or {}), "ecolisten:provider": "openfreemap"}
            st["metadata"] = meta | (note or {})
            return JSONResponse(st)
        except (httpx.HTTPError, HTTPException, ValueError):
            pass
    return JSONResponse(FALLBACK_STYLE | {"metadata": {"ecolisten:fallback": True, **(note or {})}})


def first_tiles(style_doc: dict) -> str | None:
    for src in (style_doc.get("sources") or {}).values():
        if src.get("tiles"):
            return src["tiles"][0]
    return None


async def tiles_served(template: str, key: str) -> bool:
    """Ask Vietmap for one tile; remember the answer so it is not asked on every page load."""
    hit = _probe.get(template)
    if hit and time.monotonic() - hit[0] < PROBE_TTL:
        return hit[1]
    url = strip_key(template)
    for k, v in PROBE_TILE.items():
        url = url.replace("{" + k + "}", v)
    try:
        await fetch(add_key(url, key))
        ok = True
    except (httpx.HTTPError, HTTPException):
        ok = False
        log.warning("Vietmap refused the probe tile; serving the open map instead")
    _probe[template] = (time.monotonic(), ok)
    return ok


@router.get("/style.json")
async def style(request: Request, region: str | None = Query(None, max_length=40)):
    s = get_settings()
    if region is not None:
        # Vietmap covers Southeast Asia only; a region whose config says otherwise gets the open map
        try:
            if not REGION_CODE.fullmatch(region):
                raise KeyError(region)
            basemap = region_config(region).get("basemap")
        except KeyError:
            raise HTTPException(404, "region_not_found") from None
        if basemap != "vietmap":
            return await open_or_offline_style(s)
    if not s.vietmap_api_key:
        return await open_or_offline_style(s)
    try:
        body, _ = await fetch(s.vietmap_style_url.replace("{key}", s.vietmap_api_key))
        template = first_tiles(json.loads(body))
    except (httpx.HTTPError, HTTPException, ValueError):
        return await open_or_offline_style(s)
    if template and not await tiles_served(template, s.vietmap_api_key):
        return await open_or_offline_style(s, {"ecolisten:vietmap": "tiles_refused"})
    text = scrub(rewrite(body.decode("utf-8"), ""), s.vietmap_api_key)
    return JSONResponse(json.loads(text))


@router.get("/proxy")
async def proxy(u: str = Query(..., max_length=2000)):
    return await forward(u)


@router.get("/proxy{suffix}")
async def proxy_sprite(suffix: str, u: str = Query(..., max_length=2000)):
    """MapLibre asks for <sprite>.json, .png, @2x.json and @2x.png; the suffix belongs to the Vietmap path."""
    if suffix not in SPRITE_SUFFIXES:
        raise HTTPException(404, "not_found")
    parts = urlsplit(u)
    return await forward(urlunsplit(parts._replace(path=parts.path + suffix)))


async def forward(u: str) -> Response:
    s = get_settings()
    parts = urlsplit(u)
    if parts.scheme != "https" or parts.hostname not in ALLOWED_HOSTS:
        raise HTTPException(400, "host_not_allowed")
    if not s.vietmap_api_key:
        raise HTTPException(503, "basemap_key_missing")
    body, ctype = await fetch(add_key(strip_key(u), s.vietmap_api_key))
    if ctype == "application/octet-stream":
        # Vietmap sends raster tiles without a Content-Type header
        ctype = next((t for magic, t in IMAGE_MAGIC if body.startswith(magic)), ctype)
    if "json" in ctype:
        body = scrub(rewrite(body.decode("utf-8"), ""), s.vietmap_api_key).encode()
    return Response(body, media_type=ctype, headers={"Cache-Control": "public, max-age=86400"})
