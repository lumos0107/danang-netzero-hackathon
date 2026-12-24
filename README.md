# EcoListen

Forest sound → alert → a person decides. EcoListen records sound near power projects in the
Da Nang region, turns loud sudden sounds into events, and walks each event through seven steps
that a person must confirm. Residents see projects, documents and report problems; developers
see their own projects and answer; moderators review every alert.

Phase 0 is a demo that runs on one laptop. Companies, people and documents that were invented
are labelled **Sample data**; detections that did not come from real forest audio are labelled
**Simulated**. The detector is a loudness threshold, not an AI model, and the UI says so.

## Start

Docker runs inside WSL; Node runs on Windows.

```bash
# 1. optional: the Vietmap base map. Without a key the map uses OpenStreetMap (OpenFreeMap,
#    no key); without internet it draws an offline fallback.
cp .env.example .env            # then put your key in VIETMAP_API_KEY; never commit .env

# 2. database + API + web (production build)
wsl docker compose --profile web up -d --build

# 3. first run only: load the reference and sample data
wsl docker compose run --rm api python -m ecolisten_api.seed

# 4. optional, once with internet: real recordings behind three sample events, then reset the data.
#    Only 3 WAV files (~0.9 MB) come from Zenodo, checked by SHA-256, kept in data/audio/ (never in git).
#    Without them the sample events keep a synthesised sound labelled Simulated.
wsl docker compose run --rm api python -m ecolisten_api.fetch_clips
wsl docker compose run --rm api python -m ecolisten_api.seed --reset
```

Recordings used by step 4 (CC BY 4.0; the player names the place, the source and the licence):

| Event | Recording | Source |
|---|---|---|
| Loud sound at A Vương 5 | Gunshot, smartphone recorder, Chư Mom Ray National Park, 2019 | Vu, Phan, Le & Clink (2024), https://doi.org/10.5281/zenodo.13893977 |
| Gibbon at Nước Biêu 1 (open and closed) | Gibbon song, Đakrông Nature Reserve, Quảng Trị, 2021 | Clink et al. (2024), https://doi.org/10.5281/zenodo.12706803 |

They were recorded there, not at the demo recorders, so the events stay simulated samples. The level is
raised to a -3 dBFS peak for listening. The loudness detector does not name sounds: the gunshot event is
still "loud sound".

| What | Address |
|---|---|
| Web (vi / en / ko) | http://localhost:3000/vi |
| API health | http://localhost:8000/api/health → `{"status":"ok","db":"ok"}` |
| API docs | http://localhost:8000/docs |

For web development, start only the database and API, then run Next.js on Windows.
Both use port 3000, so stop the `web` container first.

```bash
wsl docker compose up -d --build
wsl docker compose stop web
cd frontend/web && npm ci && npm run dev
```

Reset the demo data (removes events created during a demo):

```bash
wsl docker compose run --rm api python -m ecolisten_api.seed --reset
```

## Three sites

Sign-in is faked: open **Sign in** and pick a sample persona.

| Site | Start at | Personas |
|---|---|---|
| Residents | `/vi` map, `/vi/report` | no account needed |
| Developer | `/vi/corp` | Minh Tran (owner), Jiwoo Kim (site manager), Lan Nguyen (contractor), Huy Pham (consultant) |
| Moderator | `/vi/admin` | Ha Le (moderator), Tuan Ho (ranger), Quang Vo (administrator) |

Live demo: sign in as Ha Le, open `/vi/admin/live`, press **Start listening** and play a sharp sound
from a phone about 1 m from the laptop. The event waits at step 4 until a person decides.
See `docs/DEMO_SCRIPT.md` once it exists.

## Checks

```bash
wsl docker compose run --rm api pytest -q
wsl docker compose run --rm api ruff check .
cd frontend/web && npm run lint && npm run typecheck && npm test
```

## Repository

```
apps/api/          FastAPI service: events, ingest, detectors, reports, decisions, basemap proxy
frontend/web/      Next.js app: resident, developer and moderator sites (vi, en, ko)
configs/           region and ruleset JSON
data/reference/    communes, plants, candidates and plant locations with sources
models/            registry.json; ONNX files are delivered later and never committed
docs/              architecture and development workflow
BACKLOG.md         phase-0 tasks and their status
```

## Rules that never change

- Every UI string exists in Vietnamese, English and Korean.
- The detector output is never a biodiversity score; a person confirms every alert.
- Public coordinates of protected-species detections are rounded to 0.1°; recorder locations
  are never public.
- The Vietmap key stays in `.env` and is added by the API proxy only. Until it is set, the base map is
  OpenStreetMap through OpenFreeMap (ODbL, attribution shown on the map), kept within about 2° of the
  region so the view never pans out to offshore islands labelled differently from Vietnamese maps.
  With a key, the API first asks Vietmap for one tile: a plan that loads the style but refuses tiles
  (HTTP 423 "Your request is limited") would leave the map blank, so the open map is served instead
  and the API log says "Vietmap refused the probe tile". The answer is kept for 10 minutes; restart
  the API (`wsl docker compose restart api`) after the plan changes.
