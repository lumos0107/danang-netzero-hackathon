# EcoListen backlog: phase 0 (one-laptop demo)

Product ready: **24 December 2026, end of day** (slides are built from it on 25–28 December).
Pitch: **29 December 2026**. Scope: phase 0 of `docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md` only.

Each task takes at most half a day and leaves something that can be shown.
Status: `todo` · `doing` · `done` (done = acceptance check was run and passed).
Checks run inside Docker (WSL): `wsl docker compose run --rm api pytest -q`, and the web checks in `frontend/web`.

| ID | Outcome | Files | Acceptance check | Depends on | Status |
|---|---|---|---|---|---|
| P0-00 | Figma mockup (31 screens) imported: tokens + screen map R*/C*/A* → route → task | `DESIGN.md`, `docs/design/SCREEN_MAP.md`, `frontend/web/src/app/globals.css` | All 31 frames listed with route and owning task; colours in code come from tokens | Figma MCP authenticated | doing |
| P0-01 | Repo boots: Postgres + API + web in Docker Compose (WSL) | `docker-compose.yml`, `apps/api/`, `frontend/web/`, root files | `wsl docker compose up -d --build`; `curl :8000/api/health` → `"db":"ok"`; `:3000` loads | — | done |
| P0-02 | UI in vi/en/ko with switcher; three site entries; sample-data badge | `frontend/web/messages/*.json`, `src/i18n/*`, `src/app/[locale]/layout.tsx` | `npm test` fails when one key is removed from `ko.json`; switching language keeps the page | P0-01 | done |
| P0-03 | Event model, 7-step state machine, hash-chained log | `apps/api/ecolisten_api/modules/events/`, `core/audit.py` | pytest: steps 1–3 automatic; step 4 needs a person; false alarm closes and is kept; unclear field check returns to step 4; close locks the log; tampering breaks the chain | P0-01 | done |
| P0-04 | Event page: graph ⇄ list, current step, % done, who acts next; sample-event button | `src/app/[locale]/events/`, `src/components/events/` | Button creates a simulated event shown at step 4 in both views, in 3 languages | P0-02, P0-03 | done |
| P0-05 | Reviewer actions with reason; event goes 1 → 7 in the UI | `src/components/events/ReviewActions.tsx`, `modules/events/service.py` | Clicking through ends at step 7 with the log hash; no control skips step 4 | P0-04 | done |
| P0-06 | Loudness detector, ingest endpoint, window merge; ONNX slot ready | `modules/ingest/`, `modules/detectors/{loudness,onnx_detector}.py`, `configs/regions/da-nang.json`, `models/registry.json` | pytest: silence → no event; click → 1 event; 3 clicks within 2 s → 1 event; ONNX detector reports "missing" until model files exist | P0-03 | done |
| P0-07 | Microphone page: level meter, 1-s WAV chunks, live event link, "no AI model yet" notice | `src/app/[locale]/listen/`, `src/lib/wav.ts` | A phone plays a clip ~1 m away → event appears within 3 s and waits at step 4 | P0-05, P0-06 | doing |
| P0-08 | Reference data seeded: communes, 13 candidates, 22 operating + 7 under construction, reserves, decision table | `data/reference/`, `data/SOURCES.md`, `apps/api/ecolisten_api/seed.py` | Seed prints 13 / 22 / 7; candidate MW sums to 211 | P0-01 | done |
| P0-09 | Plant locations researched and pinned at the plant, each with precision + source | `data/reference/plant_locations.csv`, `docs/adr/0001-pin-plant-locations.md` | Every one of the 42 plants has lat/lon, `precision` (site / estimated / commune) and a source URL | P0-08 | doing |
| P0-10 | Vietmap base map via server proxy; offline fallback | `modules/basemap/`, `src/components/map/` | pytest: key absent from every proxied response; `git grep` finds no key; map loads without key | P0-08 | done |
| P0-11 | Resident map: plant pins by status, precision shown, commune tree cover | `src/app/[locale]/(resident)/` | 42 pins; popup shows precision and source | P0-09, P0-10 | done |
| P0-12 | Decision support: 13 projects, components, 5–95 % range, blocking rules, missing data, advice | `modules/decisions/`, `configs/rulesets/da-nang-0.1.json` | 7 "avoid first", 6 "survey more", 0 "may proceed"; labelled formula with provisional weights, not AI | P0-08 | done |
| P0-13 | Fake sign-in (personas) + scope checks from relationship tables | `modules/identity/`, `apps/api/ecolisten_api/seed.py` | pytest: org that left a project → 403; consultant in two orgs sees each separately; A Vương 4 visible from both communes | P0-08 | done |
| P0-14 | Developer overview: org → region → project switcher in URL; map + table | `src/app/[locale]/developer/` | Copied URL opens the same scope; another org's project → 403 page | P0-11, P0-13 | done |
| P0-15 | Developer project detail: stations, alerts (zone only), incidents, commitments, documents, team | `src/app/[locale]/developer/[org]/[region]/[project]/` | Alerts show the zone, not the point; sample data badged | P0-14 | done |
| P0-16 | Resident project page: documents (plan 417 + sample), consultation dates, incident status | `src/app/[locale]/(resident)/projects/[id]/` | Pin → page; plan 417 link opens the source PDF | P0-11 | done |
| P0-17 | Incident report: submit (anonymous option), public status | `modules/reports/`, resident report page | pytest: public API never returns reporter identity | P0-16, P0-13 | done |
| P0-18 | Incident handling: company replies, moderator closes, resident reopens | `modules/reports/router.py` | pytest: developer cannot close a report on its own project | P0-17 | done |
| P0-19 | Moderator queue by region sorted by deadline; case page | `src/app/[locale]/admin/` | Pending events and reports, earliest deadline first | P0-05, P0-17 | doing |
| P0-20 | Public generalisation: species detections on 0.1° grid, 72 h delay, recorder hidden | `modules/sites/public.py` | pytest: coordinates = round(x, 1); no recorder id; unconfirmed never public | P0-05, P0-11 | done |
| P0-21 | Demo hardening: reset script, offline run, demo script, text review | `scripts/`, `docs/DEMO_SCRIPT.md` | Clean start + full script with Wi-Fi off | all | doing |
| P0-23 | Open-source base map (OpenFreeMap, OpenStreetMap data) while there is no Vietmap key | `modules/basemap/router.py`, `config.py`, `src/components/map/MapView.tsx` | pytest: no key → OpenFreeMap style; unreachable → offline fallback; map shows OSM attribution and stays within 2° of the region | P0-10 | done |
| P0-24 | Listen to an event's sound at review: only the flagged windows are kept; spectrogram player; moderators and rangers only | `modules/events/clips.py`, `src/components/events/Clip.tsx` | pytest: flagged chunk kept and served as WAV to moderator/ranger, 401 signed out, 403 other roles; quiet chunk not stored; merged windows extend the clip up to 30 s; sample and seed clips flagged synthetic. vitest: WAV decode, spectrogram rows | P0-05, P0-07 | done |
| P0-25 | Report form map: the resident pins where they stand or taps the map, then drags the pin; moderators see the point | `modules/reports/router.py`, `src/components/map/PinPicker.tsx`, `src/components/map/MapView.tsx` | pytest: point kept to 5 decimals, only in the moderator review; public report, map, project and log never show it; half a point or a point off the region map → 422. Browser: GPS pin, drag, submit, moderator sees the dragged point | P0-17, P0-23 | done |
| P0-26 | Resident site without accounts: tabs map, report, check a report (by code, no list kept), documents; no project list or public log page | `src/components/shell/residentNav.ts`, `src/app/[locale]/(resident)/check-report/` | vitest: four tabs, removed pages gone, no link to them, no report list in the browser. Browser: 390 px page without sideways scroll, code search finds a report | P0-17 | done |
| P0-27 | Public landing page in the SynapseOne layout: features, build process before and after launch, today vs with EcoListen, roadmap, what runs vs design, data and licences | `src/app/[locale]/about/page.tsx` | vitest: 6 features, 4 steps before and after with a status, every measured step has its figure and a dated source, no biodiversity-score claim, links only to existing pages. Browser: vi/en/ko, 390 px without sideways scroll | P0-02 | done |
| P0-28 | Report lookup key: codes count up, so the resident follows a report with EL-036-K7Q3 (random 4-character key); the bare code opens nothing for residents | `models.py`, `modules/reports/router.py`, `src/lib/reportCode.ts`, `src/app/[locale]/(resident)/check-report/page.tsx` | pytest: bare code or wrong key → 404 on read, reply, confirm and reopen; key never in staff, company, map, project or log answers; only the key holder confirms a fix. vitest: code format, sample codes. Browser: send → EL-0xx-XXXX → follow and reply; bare code shows the format hint | P0-26 | done |
| P0-29 | Vietmap key whose plan refuses tiles: probe one tile and serve the open map instead of a blank map; sprite .json/.png reach Vietmap through the proxy | `modules/basemap/router.py` | pytest: refused tile → OpenFreeMap style marked tiles_refused, key never in the answer, probe remembered; served tile → Vietmap style; sprite suffixes inside the proxied URL, other suffixes 404, other hosts 400. Browser: real key (423 on tiles) → map drawn with OpenFreeMap tiles | P0-23 | done |
| P0-30 | Real recordings behind three sample events: Chư Mom Ray gunshot and two Đakrông gibbon songs (CC BY 4.0), fetched once by range request, checked by SHA-256, never in git; the player names place, source and licence | `modules/events/dataset.py`, `fetch_clips.py`, `seed.py`, `src/lib/clipNote.ts`, `src/components/events/Clip.tsx` | pytest: catalogue is Vietnam-only CC BY with pinned hashes; fetch reads only the listed members, skips kept files, refuses a bad hash; seed plays them once fetched (peak -3 dBFS), keeps the synthesised sound when missing or altered; events stay simulated. vitest: dataset note links only doi.org; every place named in vi/en/ko. Browser: credit and link under the player | P0-24 | done |
| P0-31 | Landing page reachable from the resident site: “About EcoListen” in the header (icon between 1024 and 1279 px) and in the phone menu; not a fifth tab; the map stays the home page | `src/components/shell/ResidentShell.tsx` | vitest: two links to /about, four tabs, logo opens the map. Browser: 390/1024/1279/1280/1440 px in vi/en/ko, no wrapped tab, no sideways scroll, click opens /{locale}/about | P0-27 | done |
| P0-32 | The company actor is called "corp" in English (vi "Chủ đầu tư" and ko "사업자" already were); stored codes such as `author_kind = "developer"` stay | `frontend/web/messages/en.json` | vitest: no en message contains "developer" | P0-02 | done |
| P0-33 | Plan: a confirmed alert ends with advice to pause or continue construction, not only a label | `docs/PAUSE_OR_CONTINUE_PLAN.md`, `BACKLOG.md` | Plan lists the gap, inputs, starting rules, honesty rules and tasks P0-35 to P0-41 | P0-12, P0-05 | done |
| P0-34 | README for judges in the vku-open-source-2026 layout: hackathon, team of 4, problem, solution, actors (corp, not developer), screenshots, architecture image, what does not run yet, why Vietmap answers 423 | `README.md`, `docs/images/` | Every local link and image in the README exists; no screenshot shows recorder points | P0-32, P0-33 | done |
| P0-35 | Advice rule sets and API: a confirmed event becomes one advice (pause, stop now, continue, review, patrol, cannot monitor, person decides) | `configs/rulesets/{da-nang,jeju}-advice-0.1.json`, `modules/advice/` | pytest: each row of the plan's rule table gives its advice; unconfirmed event → no advice; unknown label → person decides; advice stores rule-set version and inputs | P0-05 | todo |
| P0-36 | Step 4 shows the advice that confirming will send; the moderator may change it with a reason | `src/components/events/ReviewActions.tsx`, `modules/events/service.py` | pytest: changed advice without reason → 422; reason in the log. Browser: AL-0144 at 06:10 shows "stop now" in vi/en/ko | P0-35 | todo |
| P0-37 | Step 5 sends the advice; Construction control reads it from the API (no `PAUSE_LABELS`) and pauses only after confirmation | `construction/page.tsx`, `modules/corp/router.py` | pytest: corp sees advice only for confirmed events of its project; vitest: no hard-coded pause labels. Browser: confirm a gibbon event → corp page shows the pause | P0-35 | todo |
| P0-38 | The corp acknowledges each advice (paused / continued with a reason); late ones go to the moderator queue | `modules/advice/`, corp construction page, admin queue | pytest: corp cannot close the alert; late acknowledgement flagged; both written to the log | P0-37 | todo |
| P0-39 | Restart rule: earliest restart from the last detection, then a person closes the alert | `modules/advice/`, event and construction pages | pytest: restart refused before the wait ends; allowed after wait and close | P0-37 | todo |
| P0-40 | Public summary on the resident project page after 72 h: pauses this month and whether each was acknowledged, no points | `modules/sites/public.py`, resident project page | pytest: nothing before 72 h; no coordinates or recorder ids | P0-38 | todo |
| P0-41 | Weekly work window per project ("when to build") from breeding and flood calendars and recordings (phase 1, design only) | `docs/PAUSE_OR_CONTINUE_PLAN.md` | Needs an expert breeding calendar, a flood-season calendar and one cycle of on-site recordings | P0-39 | todo |
| P0-42 | Vietmap base map draws with the public tile key: raster style `tm/tiles.json` (vector `.pbf` tiles are encoded for the Vietmap SDK and MapLibre draws only the background); PNG tiles get an image Content-Type | `config.py`, `modules/basemap/router.py` | pytest: default style is the raster one; served style keeps the raster source behind the proxy, no key; PNG without Content-Type → image/png. Browser: project MapLibre draws Vietmap raster tiles through the proxy. Needs `VIETMAP_STYLE_URL` removed from `.env` | P0-29 | done |
| P0-43 | User guide per actor: every page of the resident, corp and staff sites with its address, who uses it, what it means and what to do, with Playwright screenshots; the capture is read-only and drives the installed Chrome (no browser download) | `docs/USER_GUIDE.md`, `docs/images/guide/`, `frontend/web/scripts/capture-guide.mjs`, `frontend/web/tests/user-guide.test.ts`, `frontend/web/package.json` | vitest: every `page.tsx` address is named in the guide, every linked picture exists and every picture is linked, the honesty labels are stated. Script: 32/32 pictures, a page with an error box fails | P0-26, P0-31, P0-32 | done |
| P0-44 | Base map per region: Vietmap covers Southeast Asia only (its tiles over Jeju are empty), so Da Nang draws Vietmap and Jeju draws OpenStreetMap through OpenFreeMap | `modules/basemap/router.py`, `configs/regions/jeju.json`, `src/lib/basemap.ts`, `MapView.tsx` and every page that draws a map | pytest: jeju → open map without asking Vietmap; da-nang and no region → Vietmap; unknown or malformed region → 404. vitest: every MapView names its region. Browser: Jeju resident map and corp project show OSM, Da Nang shows Vietmap | P0-42 | done |
| P0-45 | Product page hero: dark valley banner (art from the GitHub Pages demo) with title and actions, then a live mini map of Da Nang (real pins on the Vietmap base map) in place of the event illustration; eyebrow names the regions instead of "phase 0 demo" | `src/app/[locale]/about/page.tsx`, `public/valley.svg`, `messages/*.json` | vitest: page uses /valley.svg and a non-interactive Da Nang MapView, no EventCard; eyebrow never says phase 0 or demo in vi/en/ko. Browser: 1440 px and 390 px in vi/en, mini map shows 42 pins | P0-27, P0-44 | done |
| P0-22 | A company replies only on reports of projects it takes part in now | `modules/reports/router.py`, `modules/identity/service.py` | pytest: contractor on another project → 403 and status unchanged; owner and contractor on their own project → 200 | P0-18 | done |

## Status notes (24 Dec 2026)

Measured today:
- API: 29 passed. ruff is clean.
- Web: lint and typecheck are clean. `npm test` has 8 passed.
- `docker compose --profile web up -d --build` starts db, api and web.
- Headless Chrome ran the UI checks.

Open items:
- **P0-00:** screens were built from the Figma file through the REST API, because the Figma MCP was not authenticated. `DESIGN.md` and `SCREEN_MAP.md` are not written yet.
- **P0-07:** passed with Chrome's fake microphone. A 12-s file with two bangs gave AL events at step 4, and quiet chunks gave none. Still to do: a real phone about 1 m from the laptop.
- **P0-09:** all 42 Da Nang plants have a precision label and a source: site 4, approximate 1, estimated 4, commune 34. The 43rd row is the Jeju sample site. Most are commune centres: the plant sites are not published.
- **P0-10:** there is no Vietmap key on this laptop. Only the offline fallback and the key-leak test were checked. Until a key is set, the base map is OpenStreetMap (P0-23).
- **P0-19:** the queue sorts by urgency, then oldest first. It has no explicit deadline field yet.
- **P0-21:** done so far: the README and `docs/DEMO_SCRIPT.md`. Still to do: a run with Wi-Fi off, and the text review.

## Cut order if time runs out
1. P0-18 → keep submit + status only.
2. P0-19 → review from the event page.
3. P0-15 → alerts and incidents only.
4. P0-12 range chart → table only.
5. P0-16 → documents inside the map popup.

Never cut: three languages, microphone → 7 steps → human confirmation, sample/simulated labels,
the loudness-threshold notice, 0.1° rounding.

## Decisions taken (24 Dec 2026)
- No existing prototype is reused; everything is built here.
- Plants are pinned at the plant location found by research, with a visible precision label
  (overrides the architecture note "do not pin dam locations"; see ADR 0001).
- ONNX models arrive later from the research team; the API keeps a slot that loads them when present.
- Sign-in is faked with sample personas; no Keycloak in phase 0.
- Schema is created by SQLAlchemy at start-up; Alembic migrations start in phase 1.
