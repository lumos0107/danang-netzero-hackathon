"""Vietmap base map through the API, so the key never reaches the browser.

/api/basemap/style.json fetches the Vietmap style with the key, then rewrites every Vietmap URL in it
to /api/basemap/proxy?u=<url without key>. The proxy re-adds the key and only talks to Vietmap hosts.
Without a key (or when Vietmap fails) the style is the open-source OpenFreeMap style (OpenStreetMap data,
no key); its tiles load straight from tiles.openfreemap.org. When that cannot be reached either, the style
is an offline fallback (land colour only) and the web draws its own layers on top.
"""

import json
import re
from collections import OrderedDict
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit

import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import JSONResponse, Response

from ...config import get_settings

router = APIRouter(prefix="/api/basemap", tags=["basemap"])
ALLOWED_HOSTS = {"maps.vietmap.vn"}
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


async def open_or_offline_style(s) -> JSONResponse:
    """OpenFreeMap style while there is no Vietmap key; the offline fallback when it cannot be reached."""
    if s.open_basemap_style_url:
        try:
            body, _ = await fetch(s.open_basemap_style_url)
            st = json.loads(body)
            st["metadata"] = {**(st.get("metadata") or {}), "ecolisten:provider": "openfreemap"}
            return JSONResponse(st)
        except (httpx.HTTPError, HTTPException, ValueError):
            pass
    return JSONResponse(FALLBACK_STYLE | {"metadata": {"ecolisten:fallback": True}})


@router.get("/style.json")
async def style(request: Request):
    s = get_settings()
    if not s.vietmap_api_key:
        return await open_or_offline_style(s)
    try:
        body, _ = await fetch(s.vietmap_style_url.replace("{key}", s.vietmap_api_key))
    except (httpx.HTTPError, HTTPException):
        return await open_or_offline_style(s)
    text = scrub(rewrite(body.decode("utf-8"), ""), s.vietmap_api_key)
    return JSONResponse(json.loads(text))


@router.get("/proxy")
async def proxy(u: str = Query(..., max_length=2000)):
    s = get_settings()
    parts = urlsplit(u)
    if parts.scheme != "https" or parts.hostname not in ALLOWED_HOSTS:
        raise HTTPException(400, "host_not_allowed")
    if not s.vietmap_api_key:
        raise HTTPException(503, "basemap_key_missing")
    body, ctype = await fetch(add_key(strip_key(u), s.vietmap_api_key))
    if "json" in ctype:
        body = scrub(rewrite(body.decode("utf-8"), ""), s.vietmap_api_key).encode()
    return Response(body, media_type=ctype, headers={"Cache-Control": "public, max-age=86400"})
