<p align="center">
  <img src="frontend/web/public/ecolisten-mark.svg" width="96" alt="EcoListen">
</p>
<h1 align="center">EcoListen</h1>
<h3 align="center">Listen before building: acoustic monitoring and public accountability for renewable energy in forests and at sea</h3>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.1%20preview-24704C" alt="Version 0.1 preview">
  <img src="https://img.shields.io/badge/regions-Da%20Nang%20%C2%B7%20Jeju-70B83C" alt="Regions: Da Nang and Jeju">
  <img src="https://img.shields.io/badge/UI-vi%20%7C%20en%20%7C%20ko-0EA5E9" alt="UI in Vietnamese, English and Korean">
  <img src="https://img.shields.io/badge/FastAPI-Next.js%20%C2%B7%20PostgreSQL%20%C2%B7%20MapLibre-13231B" alt="FastAPI, Next.js, PostgreSQL, MapLibre">
</p>

<p align="center">
  <a href="https://thuyduong115.github.io/ecolisten/">Live demo</a> ·
  <a href="#product-tour">Product tour</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="docs/USER_GUIDE.md">User guide</a>
</p>

---

**EcoListen** places low-cost recorders around energy projects in forests and at sea, flags the sounds
that matter (gunshots, gibbon calls, dolphins, heavy machinery) and puts every alert in front of a
person before anyone acts on it. Residents, project companies, rangers and moderators work from the same
map, the same project page and the same tamper-evident log, each with the access their role allows.

EcoListen is set up for two regions: **Da Nang, Viet Nam** (small hydropower in the Annamite forests)
and **Jeju, Korea** (offshore wind near the island's dolphin population).

## Why EcoListen

Net zero needs many new power plants, and the best sites for them often hold nature worth protecting.

- **Da Nang** plans 373 MW of small hydropower and 300 MW of pumped storage for 2026–2030, mostly in the
  forested mountains of former Quảng Nam (EVN, 25 Aug 2026). The 13 candidate projects in plan
  417/KH-UBND (211 MW) are listed only by commune, next to 22 plants already running and 7 being built.
  In October 2020, floods and landslides in the area killed 43 people; in June 2021 the province proposed
  scrapping 6 projects that would take more than 371 ha of forest (VnExpress).
- **Jeju** targets 10 GW of offshore wind along a coast where about 120 Indo-Pacific bottlenose dolphins
  live.

Ecological sensitivity is usually checked late, with costly one-off surveys. Companies and conservation
groups argue without shared evidence, and projects stall. Residents who hear blasting at night have no
safe channel to report it. Once construction starts, nobody keeps listening.

## How it works

1. **Listen.** Recorders at candidate and construction sites send one-second sound windows.
2. **Detect.** A detector flags loud events; windows from the same moment merge into one event.
3. **Verify.** A moderator listens to the clip and confirms, rejects or asks for more evidence. No alert
   reaches rangers or the company before this step.
4. **Act.** Rangers check the field; the company answers in public; every step is written to a
   hash-chained log that cannot be edited afterwards.
5. **Decide with stated rules.** For candidate sites, a published rule set (not an AI score) recommends
   *avoid first* or *survey more*, and shows every component and every missing piece of data.

The acoustic method comes from the team's Jeju work, where a ResNet18 model on spectrograms detected
dolphin whistles with accuracy 0.90 and F1 0.85. The forest models reach F1 0.947 on gunshots and 0.906
on gibbon calls in testing; they ship in version 0.2 (see [Roadmap](#roadmap)).

## Who uses it

| Role | Who | What they do |
|---|---|---|
| **Residents** | People living near a project | See every plant, document and consultation date; report an issue without an account and pin it on the map; follow it with a private code |
| **Corp** | Project owner, site manager, contractor, consultant | See only the projects their company takes part in; answer reports in public; track commitments; read alerts as a zone, never a point; use decision support for candidate sites |
| **Moderators** | Independent reviewers, one region each | Listen to every alert and confirm, reject or ask for more evidence; accept and close reports; approve documents |
| **Rangers** | Forest protection teams | Receive confirmed alerts; check the field and record the result |
| **Administrators** | Platform operators | Accounts, companies, recorders and models |
| **Authorities** *(planned)* | Provincial and commune government | Evidence for appraisal and inspection |
| **Researchers and NGOs** *(planned)* | Universities, conservation groups | Comparable data with species locations generalised |

## Product tour

| Public map: every plant, with the precision of each pin | Mobile, Vietnamese |
| :---: | :---: |
| ![Resident map](docs/images/screens/resident-map.png) | <img src="docs/images/screens/resident-map-vi-phone.png" width="260" alt="Resident map on a phone"> |

| Report an issue, no account needed | Event processing: a person confirms at step 4 |
| :---: | :---: |
| ![Report form](docs/images/screens/report-form.png) | ![Event graph](docs/images/screens/event-graph.png) |

| Live listening: the detector answers, a person decides | Decision support for candidate sites |
| :---: | :---: |
| ![Live listening](docs/images/screens/live-listen.png) | ![Decision support](docs/images/screens/corp-decision.png) |

| Company portfolio across regions | Project view: alerts as a zone, recorders never as points |
| :---: | :---: |
| ![Corp portfolio](docs/images/screens/corp-overview.png) | ![Corp project detail](docs/images/screens/corp-detail.png) |

| Jeju: offshore wind on the open map | Product page with the live map |
| :---: | :---: |
| ![Jeju map](docs/images/screens/jeju-map.png) | ![Product page](docs/images/screens/landing.png) |

A step-by-step guide for each role, with screenshots, is in [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

## Architecture

<p align="center">
  <img src="docs/images/architecture.svg" width="100%" alt="EcoListen architecture">
</p>

A Next.js web app serves three sites (residents, corp, moderators) in Vietnamese, English and Korean.
One FastAPI application, split into modules, handles ingest, detection, events, reports, decisions,
identity and the map proxy, on PostgreSQL. The target design for scale (recorder fleet, queue, AI
workers, CDN for public data) is in [docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md](docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md).

### From sound to action

```mermaid
flowchart LR
  S1[1. Sound recorded<br/>1-s windows] --> S2[2. Detector listens]
  S2 -->|over threshold| S3[3. Merged into one event<br/>within 2 s]
  S3 --> S4[4. A person checks<br/>moderator listens to the clip]
  S4 -->|confirm| S5[5. Alert sent<br/>rangers and corp]
  S4 -->|not a threat| FA[False alarm<br/>kept to improve the detector]
  S4 -->|more evidence| S3
  S5 --> S6[6. Field check<br/>ranger visits the place]
  S6 -->|unclear| S4
  S6 --> S7[7. Closed<br/>hash-chained log locked]
  R[Resident report<br/>same time and place] -.-> S4
```

### Design principles

- **A person decides.** Steps 1–3 run automatically; nothing skips step 4. Detector output is never
  presented as a biodiversity score.
- **Privacy by design.** Public locations of protected species are rounded to a 0.1° grid and shown
  72 hours after confirmation. Recorder locations are never public. Reporters are hidden from companies.
- **Access follows relationships.** What a person sees comes from their link to a company, a project
  or a region, not from an account type.
- **Keys stay on the server.** The Vietmap key is added by the API proxy and never reaches the browser.
- **Three languages, everywhere.** Every interface string exists in Vietnamese, English and Korean; a
  test fails otherwise.
- **Base map per region.** Da Nang uses Vietmap. Jeju uses OpenStreetMap through OpenFreeMap, because
  Vietmap covers Southeast Asia only.

## Roadmap

| Version | Status | What it brings |
|---|---|---|
| **0.1 preview** | Released, December 2026 | Public map for Da Nang and Jeju; anonymous reports with private follow-up codes; seven-step event flow with human confirmation and a hash-chained log; corp portfolio, commitments and decision support for candidate sites; live listening from a laptop microphone; vi / en / ko |
| **0.2** | In development | Acoustic models for gunshots and gibbon calls (ONNX) replacing the loudness threshold; pause-or-continue advice for the corp after a confirmed alert ([plan](docs/PAUSE_OR_CONTINUE_PLAN.md)); restart rules and corp acknowledgements |
| **0.3 field pilot** | Planned | Recorders in Trà Tập and Nam Trà My; single sign-on; database standby; queue and AI workers; about 20 recorders and 1,000 concurrent users |
| **1.0** | Planned | Both regions in production; public data from a CDN; read replicas and monthly partitions; separate data storage per country; weekly work windows ("when to build") from breeding and flood calendars |

**What version 0.1 includes and what it does not.** The detector in 0.1 is a loudness threshold: it
flags loud, sudden sounds but does not name them, and the interface says so. Organisations, people and
incidents in the preview are sample data and are marked *Sample data* in the app; alerts that did not
come from field recordings are marked *Simulated*. Sign-in uses sample personas.

## Getting started

### Live demo

The public demo runs on GitHub Pages: <https://thuyduong115.github.io/ecolisten/>. It is this web app,
built as static pages, with a read-only snapshot of the sample data: every resident, corp and staff page in
three languages (open **Sign in** and pick a sample persona). There is no API behind it, so actions such as
confirming an alert or sending a report are refused with a message, the microphone demo does not run and
recordings are not published. The base map is OpenStreetMap through OpenFreeMap, because the Vietmap key
stays on the server. To refresh it: seed the API, then `node scripts/snapshot-demo.mjs`,
`npm run build:pages` and `node scripts/check-pages.mjs` in `frontend/web` (task P0-48).

### Run the full platform

Requires Docker with Compose. On Windows, Docker runs inside WSL and Node runs on Windows.

```bash
# 1. configuration: the Vietmap public tile key goes in .env (never commit .env)
cp .env.example .env

# 2. database + API + web
docker compose --profile web up -d --build

# 3. first run: load reference and sample data
docker compose run --rm api python -m ecolisten_api.seed

# 4. optional: three CC BY 4.0 field recordings behind the sample events (~0.9 MB, SHA-256 checked)
docker compose run --rm api python -m ecolisten_api.fetch_clips
docker compose run --rm api python -m ecolisten_api.seed --reset
```

| Service | Address |
|---|---|
| Web (vi / en / ko) | http://localhost:3000/vi |
| Product page | http://localhost:3000/en/about |
| API health | http://localhost:8000/api/health |
| API reference (OpenAPI) | http://localhost:8000/docs |

Sign in with one of the sample personas: **Minh Tran** (corp owner), **Ha Le** (moderator), **Tuan Ho**
(ranger) or **Quang Vo** (administrator). Residents need no account.

To try live listening, sign in as Ha Le, open `/vi/admin/live`, press **Start listening** and play a
sharp sound from a phone about 1 m from the computer. The event waits at step 4 until a person decides.

### Base map

`VIETMAP_API_KEY` must be Vietmap's **public tile** key. The API uses Vietmap's raster style
(`maps/styles/tm/tiles.json`); its vector tiles are encoded for the Vietmap SDK and do not draw in
MapLibre, so leave `VIETMAP_STYLE_URL` unset. If Vietmap refuses the tiles (HTTP 423: Tile API off for the
key, the services key used instead of the tile key, or quota used up), the API serves OpenStreetMap
through OpenFreeMap instead of a blank map. After changing `.env`, recreate the API:
`docker compose up -d --force-recreate api`.

### Development

```bash
docker compose up -d --build          # database + API
docker compose stop web               # frees port 3000
cd frontend/web && npm ci && npm run dev
```

Checks:

```bash
docker compose run --rm api pytest -q
docker compose run --rm api ruff check .
cd frontend/web && npm run lint && npm run typecheck && npm test
```

## Repository layout

```
apps/api/          FastAPI service: ingest, detectors, events, reports, decisions, corp, identity, basemap proxy
frontend/web/      Next.js app: resident, corp and moderator sites (vi, en, ko)
configs/           region and rule-set configuration
data/reference/    communes, plants, candidates and plant locations with sources
models/            model registry; model files are delivered separately
docs/              architecture, user guide, plans, images
BACKLOG.md         tasks and their status
```

## Data and sources

| Data | Source |
|---|---|
| Candidate projects | Da Nang plan 417/KH-UBND (public document) |
| Existing plants, tree cover, reserves | Team research; files in `data/reference/` |
| Plant locations | Team research, OpenStreetMap and Global Energy Monitor; each pin in `data/reference/plant_locations.csv` has a precision label and a source URL |
| Base map | Vietmap (Da Nang); OpenStreetMap through OpenFreeMap, ODbL (Jeju, and fallback) |
| Field recordings behind three sample events | Zenodo, CC BY 4.0 (below) |

| Event | Recording | Source |
|---|---|---|
| Loud sound at A Vương 5 | Gunshot, smartphone recorder, Chư Mom Ray National Park, 2019 | Vu, Phan, Le & Clink (2024), https://doi.org/10.5281/zenodo.13893977 |
| Gibbon at Nước Biêu 1 (open and closed) | Gibbon song, Đakrông Nature Reserve, Quảng Trị, 2021 | Clink et al. (2024), https://doi.org/10.5281/zenodo.12706803 |

These recordings were made at those places, not at EcoListen recorders, so the events stay marked
*Simulated*. The level is raised to a -3 dBFS peak for listening, and the loudness detector in 0.1 does
not name sounds, so the gunshot event reads "loud sound".

**Standards.** Data enters and leaves in existing formats. The demo uses GeoJSON, ISO 8601 times and
OpenAPI 3.1. The pilot adds GUANO recording metadata, Darwin Core species observations, CAP 1.2 alerts
and Croissant dataset cards, plus ONNX model cards once the models arrive. The full table is in
[the architecture doc](docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md#data-standards).

## Team

EcoListen was started by **Team #4 "Xin Chào 안녕"** at the **JNU–VKU CoLab Global Net-Zero Hackathon
2026**, a collaboration between Jeju National University (Korea) and the Vietnam–Korea University of
Information and Communication Technology (Da Nang).

| Member | University | Major |
|---|---|---|
| Tran Thi Thuy Duong | VKU, Da Nang | Software Engineering |
| Trinh Duong Giang | VKU, Da Nang | Computer Engineering |
| Kang Seungjun | JNU, Jeju | Computer Engineering |
| Ko Seunghyeon | JNU, Jeju | Computer Education |

## License

The source code license has not been chosen yet. Data keeps the license of its source (see above).
