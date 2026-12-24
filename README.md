<p align="center">
  <img src="frontend/web/public/ecolisten-mark.svg" width="96" alt="EcoListen">
</p>
<h1 align="center">EcoListen</h1>
<h3 align="center">Listening Before Building: AI acoustic monitoring for nature-friendly renewable energy siting</h3>

<p align="center">
  <img src="https://img.shields.io/badge/JNU%E2%80%93VKU%20CoLab-Global%20Net--Zero%20Hackathon%202026-126048" alt="JNU–VKU CoLab Global Net-Zero Hackathon 2026">
  <img src="https://img.shields.io/badge/Team%20%234-Xin%20Ch%C3%A0o%20%EC%95%88%EB%85%95-70B83C" alt="Team #4 Xin Chào 안녕">
  <img src="https://img.shields.io/badge/phase%200-one--laptop%20demo-E2A54B" alt="Phase 0 demo">
  <img src="https://img.shields.io/badge/UI-vi%20%7C%20en%20%7C%20ko-0EA5E9" alt="UI in Vietnamese, English and Korean">
  <img src="https://img.shields.io/badge/FastAPI-Next.js%20%C2%B7%20PostgreSQL-13231B" alt="FastAPI, Next.js, PostgreSQL">
</p>

<p align="center">
  <a href="#preview">Preview</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#quickstart">Quickstart</a> ·
  <a href="docs/DEMO_SCRIPT.md">Demo script</a> ·
  <a href="docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md">Full architecture</a> ·
  <a href="BACKLOG.md">Backlog</a>
</p>

---

**EcoListen** records sound near energy projects in forests and at sea, turns loud sudden sounds
into events, and walks each event through seven steps that a person must confirm. Residents see every
plant on a public map and report problems without an account. A corp sees its own projects and must
answer. Moderators and rangers review every alert before anyone acts on it.

> **Phase 0 is a demo that runs on one laptop.** Invented companies, people and documents are labelled
> **Sample data**. Detections that did not come from real forest audio are labelled **Simulated**. The
> detector is a loudness threshold, not an AI model, and the UI says so.

## Hackathon entry

This repository is **Team #4 "Xin Chào 안녕"**'s entry to the **JNU–VKU CoLab Global Net-Zero
Hackathon 2026**, run by Jeju National University (JNU, Korea) and the Vietnam–Korea University of
Information and Communication Technology (VKU, Da Nang). The final pitch is on **29 December 2026**.

| Member | University | Major |
|---|---|---|
| Tran Thi Thuy Duong | VKU, Da Nang | Software Engineering |
| Trinh Duong Giang | VKU, Da Nang | Computer Engineering |
| Kang Seungjun | JNU, Jeju | Computer Engineering |
| Ko Seunghyeon | JNU, Jeju | Computer Education |

The team has **4 members**, two in each country, so the project has two case studies with the same
method: **Da Nang** (forest sounds, small hydropower) and **Jeju** (dolphin sounds, offshore wind).

## The problem

Net zero needs many new clean power plants, and the places chosen for them often hold nature that needs
protecting.

- **Da Nang** plans 373 MW of small hydropower and 300 MW of pumped storage for 2026–2030, mostly in the
  forested mountains of former Quảng Nam (EVN, 25 Aug 2026). The 13 candidate projects in plan
  417/KH-UBND (211 MW) are listed only by commune; 22 plants already run and 7 are being built there.
  In October 2020, floods and landslides in the area killed 43 people, and in June 2021 the province
  proposed scrapping 6 projects that would take more than 371 ha of forest (VnExpress).
- **Jeju** targets 10 GW of offshore wind along a coast where about 120 Indo-Pacific bottlenose dolphins
  live.

In both places ecological sensitivity is checked late, with costly field surveys. Developers and
environmental groups have no shared data, so they repeat their own claims and projects stall. Residents
who hear blasting at night have no safe place to report it, and may depend on the company for work.
Once a plant is being built, no one hears what happens in the forest around it.

## The solution

1. **Listen.** Low-cost recorders at candidate and construction sites record sound all the time.
2. **Flag, then a person confirms.** A detector flags gunshots, gibbon calls, dolphins or loud machinery.
   Nothing reaches rangers or the corp until a moderator has listened and confirmed (step 4 of 7).
3. **See it together.** Residents, the corp, rangers and moderators look at the same map, the same
   project page and the same tamper-evident log. Each sees only what their role allows.
4. **Decide with stated rules.** For candidate sites, a fixed-rule decision aid (not AI, never a
   biodiversity score) says *avoid first* or *survey more* and shows every component and what data is
   missing.

The method was first tested in Jeju: a ResNet18 model on spectrograms detected dolphin whistles with
accuracy 0.90 and F1 0.85. The team's forest models reach F1 0.947 on gunshots and 0.906 on gibbon calls
(52 clips only). These models are not in the demo yet; see [What does not run yet](#what-does-not-run-yet).

## Actors

| Actor | Who | What they do in EcoListen | Phase-0 site and persona |
|---|---|---|---|
| **Resident** | People living near a project | See plants, documents and consultation dates; report an issue anonymously and pin it on the map; follow it with a private code | `/vi`, no account |
| **Corp** | Project owner, site manager, contractor, consultant | See only the projects their company takes part in; answer reports in public; meet commitments; read alerts as a zone, never a point; decision support for candidate sites | `/vi/corp`: Minh Tran, Jiwoo Kim, Lan Nguyen, Huy Pham |
| **Moderator** | Independent reviewer for one region | Listen to each alert and confirm, reject or ask for more evidence; accept or close reports; approve documents | `/vi/admin`: Ha Le |
| **Ranger** | Forest protection team | Receive confirmed alerts; check the field and record the result (step 6) | `/vi/admin`: Tuan Ho |
| **Administrator** | Platform staff | Accounts, companies, recorders and models | `/vi/admin`: Quang Vo |
| **Authority** | Provincial and commune government | Evidence for appraisal and inspection | Design only, not in phase 0 |
| **NGOs and researchers** | Conservation groups, universities | Comparable data with species points generalised | Design only, not in phase 0 |

Sign-in is faked in phase 0: open **Sign in** and pick a sample persona.

## Preview

| Resident map: 42 plants, precision of each pin | Phone, Vietnamese |
| :---: | :---: |
| ![Resident map](docs/images/screens/resident-map.png) | <img src="docs/images/screens/resident-map-vi-phone.png" width="260" alt="Resident map on a phone"> |

| Report an issue, no account | Event processing: seven steps, a person at step 4 |
| :---: | :---: |
| ![Report form](docs/images/screens/report-form.png) | ![Event graph](docs/images/screens/event-graph.png) |

| Live demo: a phone plays a sound, the laptop listens | Corp: should we build at this candidate site? |
| :---: | :---: |
| ![Live demo](docs/images/screens/live-listen.png) | ![Decision support](docs/images/screens/corp-decision.png) |

| Corp portfolio | Corp project: alerts as a zone, recorders never as points |
| :---: | :---: |
| ![Corp portfolio](docs/images/screens/corp-overview.png) | ![Corp project detail](docs/images/screens/corp-detail.png) |

| Landing page for judges (English) | Landing page (Korean) |
| :---: | :---: |
| ![Landing page](docs/images/screens/landing.png) | ![Landing page in Korean](docs/images/screens/landing-ko.png) |

Screenshots were taken on 24 December 2026 from the seeded demo (`seed --reset`), with headless Chrome at
1440 × 900 (phone: 390 × 844). The base map in them is OpenStreetMap; see [Base map](#base-map-vietmap).

## Architecture

<p align="center">
  <img src="docs/images/architecture.svg" width="100%" alt="EcoListen phase-0 architecture">
</p>

What runs in phase 0: a Next.js web app with three sites, one FastAPI application split into modules,
and PostgreSQL, all in Docker Compose on one laptop. The target design for a pilot (recorders, queue,
AI workers, CDN for public data) is in [docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md](docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md).
A PNG copy for slides is at `docs/images/architecture.png`.

### From sound to action: the event life cycle

```mermaid
flowchart LR
  S1[1. Sound recorded<br/>1-s windows] --> S2[2. Detector listens<br/>loudness threshold today]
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

Steps 1–3 run by themselves. No control skips step 4. Every step is written to a hash-chained log, so
changing an old entry breaks the chain.

### Rules that never change

- Every UI string exists in Vietnamese, English and Korean; a test fails otherwise.
- The detector output is never a biodiversity score; a person confirms every alert.
- Public coordinates of protected-species detections are rounded to 0.1° and shown 72 h after a person
  confirms them. Recorder locations are never public.
- The Vietmap key stays in `.env` and is added by the API proxy only.

## What does not run yet

| Gap | Today | Plan |
|---|---|---|
| AI models | The ONNX models are not delivered yet. The detector is a loudness threshold (F1 0.43 on gunshots in the team's test) and cannot name sounds; the UI says so | The API has an ONNX slot that loads the models when `models/` holds them |
| **Pause or continue?** | A confirmed alert ends with a label ("Loud machinery") and who is told. No step advises the corp to pause or continue construction; *Construction control* pauses only for four animal labels fixed in the web code | [docs/PAUSE_OR_CONTINUE_PLAN.md](docs/PAUSE_OR_CONTINUE_PLAN.md), tasks P0-35 to P0-41 |
| When to build | Decision support answers *where* (avoid first / survey more), not *when* | Needs an expert breeding calendar, a flood-season calendar and one cycle of on-site recordings (P0-41) |
| Real sign-in | Sample personas, no password | Keycloak in phase 1 |

## Quickstart

Docker runs inside WSL; Node runs on Windows.

```bash
# 1. optional: the Vietmap base map (see "Base map" below). Without a key the map uses
#    OpenStreetMap (OpenFreeMap, no key); without internet it draws an offline fallback.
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

| What | Address |
|---|---|
| Web (vi / en / ko) | http://localhost:3000/vi |
| Landing page | http://localhost:3000/en/about |
| API health | http://localhost:8000/api/health → `{"status":"ok","db":"ok"}` |
| API docs | http://localhost:8000/docs |

**Live demo:** sign in as Ha Le, open `/vi/admin/live`, press **Start listening** and play a sharp sound
from a phone about 1 m from the laptop. The event waits at step 4 until a person decides. The full
script is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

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

### Base map (Vietmap)

The API uses `VIETMAP_API_KEY` only for map tiles, and needs Vietmap's **public tile** key. The map uses
Vietmap's **raster** style (`maps/styles/tm/tiles.json`, PNG tiles at 2×). Vietmap's vector style
(`style.json`) loads, but its tiles are encoded for the Vietmap SDK, so MapLibre draws only a beige
background. Leave `VIETMAP_STYLE_URL` out of `.env`, or set it to
`https://maps.vietmap.vn/maps/styles/tm/tiles.json?apikey={key}`.

The API first asks Vietmap for one tile. If the tile is refused, it serves the open map (OpenStreetMap through OpenFreeMap, ODbL, attribution on the map) instead
of a blank map, and the API log says "Vietmap refused the probe tile". The answer is kept for 10 minutes.

Vietmap answers **HTTP 423 "Your request is limited"** when one of these holds
([Vietmap error codes](https://maps.vietmap.vn/docs/map-api/errors/)):

- the **Tile** API is off for the key. On a Trial account, Tile is off by default, while Search and
  Route are on;
- the key is the **default** (services) key. Vietmap gives each account a separate **public tile** key
  for the map;
- the daily or total quota is used up.

To fix it, open the Vietmap console → *Consumers* → *Detail* → *Manage API key*. Either turn **Tile** on
for the key, or put the *public tile* key in `VIETMAP_API_KEY`. Then recreate the API so it reads `.env`
again (`wsl docker compose up -d --force-recreate api`); `restart` keeps the old values. The open map is kept within about 2° of the region so the view never
pans out to offshore islands labelled differently from Vietnamese maps.

## Checks

```bash
wsl docker compose run --rm api pytest -q
wsl docker compose run --rm api ruff check .
cd frontend/web && npm run lint && npm run typecheck && npm test
```

## Repository layout

```
apps/api/          FastAPI service: events, ingest, detectors, reports, decisions, corp, basemap proxy
frontend/web/      Next.js app: resident, corp and moderator sites (vi, en, ko)
configs/           region and ruleset JSON
data/reference/    communes, plants, candidates and plant locations with sources
models/            registry.json; ONNX files are delivered later and never committed
docs/              architecture, demo script, development workflow, plans, images
BACKLOG.md         phase-0 tasks and their status
```

## Data and licences

| Data | Source |
|---|---|
| Candidate projects | Da Nang plan 417/KH-UBND (public document) |
| Existing plants, tree cover, reserves | Team research; files in `data/reference/` |
| Plant locations | Team research, OpenStreetMap and Global Energy Monitor; each pin in `data/reference/plant_locations.csv` has a precision label and a source URL |
| Base map | OpenStreetMap through OpenFreeMap (ODbL), or Vietmap with a key |
| Recordings behind three sample events | Zenodo, CC BY 4.0 (below) |

| Event | Recording | Source |
|---|---|---|
| Loud sound at A Vương 5 | Gunshot, smartphone recorder, Chư Mom Ray National Park, 2019 | Vu, Phan, Le & Clink (2024), https://doi.org/10.5281/zenodo.13893977 |
| Gibbon at Nước Biêu 1 (open and closed) | Gibbon song, Đakrông Nature Reserve, Quảng Trị, 2021 | Clink et al. (2024), https://doi.org/10.5281/zenodo.12706803 |

These recordings were made at those places, not at the demo recorders, so the events stay simulated
samples. The level is raised to a -3 dBFS peak for listening. The loudness detector does not name sounds,
so the gunshot event is still "loud sound".

The team has not chosen a licence for the source code yet.
