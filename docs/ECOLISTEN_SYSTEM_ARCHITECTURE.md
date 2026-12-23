# EcoListen system architecture

Dec 24, 2026 · @Duong

Proposal: a modular FastAPI application, separate AI workers, and public data served from a CDN. This is enough for 1,000 concurrent users and 1 million accounts. If 1 million people visit at the same time, the system adds machines and pushes more traffic to the CDN. It does not need a rewrite.

Three decisions shape the design:

- User load and audio load are separate. More viewers are absorbed by the CDN; more recorders are absorbed by the AI workers.

- A person always confirms an alert. The measured false-alarm rate is too high to send model output straight to rangers.

- Locations of endangered species never reach the public map at original precision. If they leaked, a conservation map would become a poaching map.

Scale assumption: “1 million and 1 thousand at the same time” is read as 1 million accounts, with 1,000 people active at once. The case of 1 million concurrent users is sized separately in the load section.

Status: this is a design. No component has been deployed or load-tested. Measured figures are marked “measured”; the rest are assumptions.

## Pipeline results and what they mean for the design

The pipeline is good enough to detect gunshots and gibbon calls in public data, but not to score biodiversity. Figures come from the research/forest-acoustics branch, version of 23 December 2026.

| Team result | Measurement | Consequence for the system |

|---|---|---|

| Gunshot detection (ResNet18, ImageNet) | F1 0.947 on the test set; 0.920 in 5-fold cross-validation | Usable as a first filter, not as a final alert |

| Detection of the gibbon Nomascus annamensis | F1 0.906; only 52 clips contain gibbons | Show with confidence and sample size |

| Robustness to forest background noise | F1 0.903 at 1x noise; 0.858 at 2x; 0.590 at 4x | Store the noise level with each detection; lower confidence when noise is high |

| Counting bird species from sound | r = 0.33; R² = 0.11 | Do not build a “biodiversity score” from this model |

| Locations of 13 candidate projects (211 MW) | Known only at commune level; median tree cover of the 11 communes is 92% | Colour the map by commune; do not pin dam locations |

| Cumulative pressure in Trà Tập | 4 plants operating, 1 under construction, 6 candidates | The site comparison screen needs a “what is already here” column |

The repository still has three gaps that directly affect the app:

- The model files are missing. predict_audio.py needs a models/ folder with .onnx files and model_card.json, but the branch does not have it yet.

- There is no chainsaw model. The app plan mentions chainsaw alerts, but the experiments cover only gunshots and gibbons.

- There is no audio recorded in the candidate communes. The README lists only two short clips from Sơn Trà.

## Target architecture

![figure](image omitted)

EcoListen target architecture · audio path on the left, user path on the right

The two highlighted boxes decide how far the system scales. Everyone who views the map receives the same static files from the CDN, so more views do not touch the database.

Three boundaries must hold from the first version:

- Devices only send; they never read. A stolen station cannot open data from another station.

- The public never calls the original data. Data leaves only through the public data publisher.

- The API is one application, split into modules. A team of four does not need microservices yet. A module becomes a separate service only when measurements show it is a bottleneck.

Jeju and Da Nang share one codebase. Each region differs only in configuration: recorder type, models, decision rules, map layers and where data is stored.

## Component architecture

The system has 23 components in four zones: devices and users, entry points, the EcoListen core, and the data layer.

![figure](image omitted)

Line colours show the type of flow:

- Red: audio and events from recorders, which enter the queue and then go to the AI.

- Purple: users with a role, always through the WAF and gateway.

- Green: public data, which leaves only through the Public Data Publisher and then the CDN.

- Grey: internal calls between components.

## Stakeholders and access

Access comes from a person’s relationship to a project or a place, not from an account type. One company can run projects in several places, and one place can hold projects from several companies, so neither can be the single owner of the data.

### Who is involved

| Stakeholder | Linked to | Needs | Tension to manage |

|---|---|---|---|

| Residents | The communes and projects they follow | Clear plans, a way to report incidents, an answer | May depend on the company for work or compensation, so reporting must be safe |

| Developer (project owner) | Many projects, possibly through subsidiaries | One view across all sites, early warning, fewer delays | Pays for monitoring but has an interest in the result |

| Contractors and consultants | One or more projects, for a fixed period | Tasks and documents for their part | May work for competing developers |

| Provincial authority | All projects in the province | Evidence for appraisal and inspection | Must weigh energy, forests and safety |

| Commune People’s Committee | Every project and incident in the commune | A single list of what is happening locally | Close to both residents and companies |

| Rangers and forest boards | A protected area, which can cross communes | Exact, fast, confirmed alerts | Exact locations are dangerous if they leak |

| NGOs and researchers | Datasets and regions approved for them | Comparable data and visible methods | Publishing can expose species locations |

| Moderators | One region | A work queue with deadlines | Must have no stake in the projects they review |

| Administrators | The whole platform | Accounts, devices, system health | Broad technical power needs its own checks |

### How they connect

![figure](image omitted)

Stakeholder relationships · double arrows are many-to-many

Three links are many-to-many and must be tables of their own, each with a role and start and end dates:

- Person and organisation. A consultant can work for two companies and sees each one separately.

- Organisation and project. Roles are owner, contractor, consultant and operator. A parent group sees a subsidiary’s projects only when that is granted. When a company leaves a project, its access ends but the history stays.

- Project and commune. A Vương 4 lies in two communes. Trà Tập has 6 candidates, 4 operating plants and 1 under construction, so cumulative impact is shown by commune, across all companies.

The team’s data has no project owner names. The demo therefore uses invented companies, labelled as sample data.

### Three sites, one system

| Site | Overview | Detail |

|---|---|---|

| Residents | Map of power infrastructure, communes and projects they follow | Project page with documents, consultation dates and incident status |

| Developer | All projects on a map and in one table: stage, open incidents, alerts, overdue commitments, documents due | Project page with stations, alerts, incidents, commitments, documents and team |

| Admin and moderator | Queue by region, sorted by deadline | Case page with evidence, history and the next action |

The developer site keeps a switcher visible at all times: organisation, then region, then project. The chosen scope is part of the web address, so a link opens the same view. The server checks the scope on every request and never trusts the address alone.

### Who can see and do what

| Data or action | Public | Developer | Authority or ranger | Moderator | Administrator |

|---|---|---|---|---|---|

| Published documents and project status | View | View; submit for own projects | View; approve | Check and publish | View |

| Draft documents | No | Own projects | After submission | After submission | No |

| Sound alerts | Confirmed, 0.1° grid, 72 h delay | Own projects, zone only | Exact, in own area | Exact, in own region | No |

| Endangered species location | 0.1° grid | “Near the site” only | Exact, in own area | Exact, in own region | No |

| Incident report | Status and answer | Reply for own projects | Handle in own area | Assign and close | No |

| Reporter’s identity | No | No | Only if the reporter agrees | Yes, each view is logged | No |

| Score and decision rules | View | View and comment | Approve | View | No |

| Accounts and devices | No | Own team | Own team | No | Manage |

### Rules for conflicts of interest

- A company cannot close a report about itself. It replies, a moderator closes the case, and the resident can reopen it.

- Paying for a station gives no control over it. Recordings, alerts and scores cannot be edited or deleted by the owner.

- Moderators declare their ties. The system removes them from cases about those projects.

- No one holds every power. Administrators manage accounts but cannot read reporter identities; moderators handle cases but cannot change roles. Emergency access needs two people and is logged.

- Companies cannot see each other’s drafts. They see the same public data as everyone else.

### Link to the legal process

In Vietnam, the project owner must consult directly affected residents, the commune People’s Committee and the commune Fatherland Front during the environmental impact assessment. Consultation content is published online for 15 days, according to a commentary on the 2020 law and Decree 08/2022. EcoListen should record each consultation with its document version, dates, comments and replies. It supports the official process and does not replace it.

District government ended on 1 July 2025, so the model has only province and commune levels. Appraisal powers were being revised in November 2026, so the approving authority is stored per project instead of fixed in code. The Jeju team needs to confirm the Korean roles.

### How access is enforced

The API derives one access list from the three relationship tables, and PostgreSQL row-level security checks it again. Table owners bypass these policies by default, so the application must connect with a separate role. Automated tests should cover the risky cases: a company that left a project, a person in two companies, and a project in two communes.

## Proposed technology

Each choice below solves a specific EcoListen problem. The last column says when to change it.

| Component | Choice | Why it fits EcoListen | When to change |

|---|---|---|---|

| Map | Vietmap as the base map in Vietnam, MapLibre for display, PMTiles for the team’s data layers | Vietmap shows Hoàng Sa and Trường Sa as part of Vietnam. The team’s layers are static files on the CDN, with no tile server | Data layers must update every second |

| Interface | Next.js as a PWA | Rangers can open it without signal and send reports later | Deep background work on the phone is needed |

| API | FastAPI (Python) | Same language as the Korean team’s pipeline | One module becomes a bottleneck |

| AI inference | ONNX Runtime on CPU | The team already has an ONNX export script; it runs on both stations and servers | Models become several times larger than ResNet18 |

| Additional model | BirdNET 3.0 or Perch 2.0 | Perch 2.0 learned from 14,597 species and covers what the team’s models do poorly | After testing on Da Nang audio |

| Queue | NATS JetStream + KEDA | Light; adds workers according to the backlog | Many outside systems read the stream: Kafka |

| Database | PostgreSQL 18 + PostGIS | One place for spatial data, permissions and logs; uuidv7() for time-ordered keys | Analytical queries slow down the API |

| Analytics | GeoParquet + DuckDB | Researchers read files directly without touching the main database | Several teams write at once: Apache Iceberg |

| Real time | SSE and Web Push | Alerts go one way; simpler than WebSocket | Two-way exchange is needed |

| Sign-in | Keycloak (OIDC) + passkeys | There is no password to phish | An agency requires its own identity system |

Two notes from checking the sources:

- Use the .onnx files, not .pt. The current script runs on TorchScript, and PyTorch no longer recommends TorchScript.

- The BirdNET licence depends on the version. Version 3.0 uses Apache 2.0 with a usage policy; version 2.4 and earlier do not allow commercial use. ONNX conversions of Perch 2.0 list it as Apache 2.0; check Google’s original page before using it.

Devices: AudioMoth cannot send instant alerts. Its paper describes only recording to a microSD card, and sending data needs an extra module. The system therefore needs two kinds of station: low-cost AudioMoths to survey before construction, and a few connected stations at hotspots. The Rainforest Connection Guardian, which uses solar power, GSM and satellite, is a reference for the second kind.

### Vietmap base map

- Keep the key on the server. The browser calls the team’s API, which adds the key and fetches tiles from Vietmap. Synapse City already works this way. If the browser calls Vietmap directly, the key must be restricted by domain.

- The quota needs confirming. The API documentation lists 60,000 free transactions, with 25 tiles counted as one transaction. The product page says the base map is unlimited. Check the console before demo day.

- The Vietmap base map is outside the team’s static delivery. More views mean more tiles requested from Vietmap. No terms were found that allow tiles to be cached on a CDN, so ask Vietmap before scaling up.

- Jeju needs another base map. Vietmap states coverage only for Vietnam’s 34 provinces and cities.

### Interface languages

The web interface supports Vietnamese, English and Korean, and users can switch at any time. Project documents are in English.

- Interface text lives in translation files, one key per string. A missing translation should fail the CI check.

- Events and logs store codes and values, not sentences. The same alert then reads correctly in each user’s language, and the log hash does not depend on the language.

- Community reports keep their original text. A machine translation can be shown beside it, labelled as such.

- Native speakers review the ranger alerts and warnings before the pilot.

## Data standards and AI models

### Data standards

EcoListen uses existing standards where data enters and leaves the system. Inside, the PostgreSQL tables stay simple and are converted to a standard only on export.

| Data | Standard | How it is used | When |

|---|---|---|---|

| Original audio | WAV or FLAC at the original sample rate | SHA-256 hash for each file; reduced to 16 kHz only as model input | Demo |

| Recording metadata | GUANO | Stores recorder, time and location inside the WAV file or in a companion file. It was created for bats, so custom fields need the ECO prefix | Pilot |

| Time | ISO 8601 with time zone | Da Nang +07:00, Jeju +09:00 | Demo |

| Maps | GeoJSON (RFC 7946), GeoParquet, PMTiles; WGS 84 coordinates | GeoJSON for the API, GeoParquet for analysis, PMTiles for public data layers on top of Vietmap | Demo |

| Administrative codes | National commune codes and HDX P-codes | The key that joins projects, communes and tree cover; never join by commune name | Demo |

| Species observations | Darwin Core and Audiovisual Core (TDWG) | Shared with GBIF and researchers after coordinates are generalised | Pilot |

| Recorders and measurements | SOSA/SSN (W3C), NGSI-LD (ETSI) | Only if the city needs to connect it to a smart-city platform | On request |

| Alerts | CAP 1.2 (OASIS) | Sends confirmed alerts to agency systems | Pilot |

| Events and API | JSON Schema, OpenAPI 3.1 | One definition shared by stations, API and interface | Demo |

| Training datasets | Croissant 1.1 (MLCommons) | Records origin, licence and the train/test split | Pilot |

| Models | ONNX with model_card.json | Records training data, threshold, F1 and limits of use | Demo |

Two points to know before putting this on a slide:

- Passive acoustic monitoring has no widely used exchange standard yet. The group working on one proposes extending Camtrap DP. EcoListen therefore combines several standards instead of claiming to follow a single one.

- The 2023 edition of SOSA/SSN is still a W3C draft. The official recommendation is the 2017 edition.

### Licences of the data in use

| Data | Licence | Can it be used in a product |

|---|---|---|

| Chư Mom Ray gunshots, Đakrông gibbon calls | CC BY 4.0 | Yes, with attribution |

| ESA WorldCover 2021 tree cover | CC BY 4.0 | Yes, with attribution |

| HDX commune boundaries | CC BY 3.0 IGO | Yes, with attribution |

| Đồng Nai birds (WABAD) | Two entries disagree: CC BY and CC BY-NC | Research only, until the authors confirm |

### AI models

The team has measured three models. All are ResNet18 transferred from ImageNet and applied to spectrograms. The other models are plans.

| Model | Task | Result | Status |

|---|---|---|---|

| ResNet18, gunshots | Detection in a 1-second window | F1 0.947 on test; 0.920 in cross-validation | Measured; file not in the repository yet |

| ResNet18, gibbon Nomascus annamensis | Detection in a 12-second window | F1 0.906; recall 0.865 | Measured; only 52 clips contain gibbons |

| ResNet18, dolphin whistles (Jeju) | Detection to pause pile driving | F1 0.849; recall 0.814; drops to 0.552 with 1x added noise | Measured on Adriatic Sea data, not tested in Jeju |

| BirdNET 3.0 or Perch 2.0 | Bird identification and second check | Not tested | Planned |

| Speech filter | Removes human voices before storage | Not tested | Required before recorders are installed |

| Chainsaw | Detects illegal logging | No model yet | Proposed to drop from the demo |

Compare ResNet18 with a small classifier built on Perch 2.0 features, using the same data split. Perch learned from real sound while ImageNet is made of photos, so this is the cheapest test likely to improve results with only 52 gibbon clips.

## Load and scalability

One thousand concurrent users is a small load, and 1 million accounts barely increases it. Only 1 million concurrent users needs separate preparation.

| Situation | Calculation | To the CDN | To the API |

|---|---|---|---|

| 1,000 concurrent users | 1 request every 5 seconds, 5x peak | up to 1,000 requests/s | up to 1,000 requests/s, even if the CDN absorbs nothing |

| 1 million accounts | 10% active per day, 30 requests each, 10x peak | about 350 requests/s | within the figure above |

| 1 million concurrent users | 1 request every 5 seconds, 2% must reach the API | 200,000 requests/s | about 4,000 requests/s |

These factors are design assumptions. Replace them with measurements once there are real users.

With 1 million concurrent users, four things decide whether the system stays up:

- Viewers who are not signed in read only static files. A 50 KB snapshot refreshed every 60 seconds needs about 6.7 Gbit/s, which is the CDN’s job.

- SSE is only for people on duty. If 1% need instant updates, that is 10,000 connections instead of 1 million.

- The API keeps no state, so pods scale with CPU and latency. PostgreSQL has read replicas with PgBouncer in front.

- Under overload, features are reduced in order. Custom comparisons go first; the map and alerts stay until last.

### Audio load

The number of recorders, not the number of users, decides the AI cost. One CPU core handles about 31 continuous recorders at 60% utilisation.

| Quantity | One recorder | 1,000 recorders |

|---|---|---|

| Original audio, 48 kHz, 16-bit, mono | 8.3 GB/day | 8.3 TB/day |

| Windows to score (gunshot every 0.5 s, gibbon every 6 s) | 187,200/day | 2,167/s |

| CPU cores at 60% utilisation | 0.03 | about 32 |

| If only 200 five-second clips are sent per day (16 kHz) | 32 MB/day | 32 GB/day |

Speed measured on 24 December 2026: 113 windows/s on one 2.1 GHz Xeon core, ONNX Runtime 1.32, batch of 32. The test used a ResNet18 with the correct input size but random weights, because the model files are not in the repository yet. The figure therefore describes speed only, not accuracy, and excludes file reading.

Two conclusions: inference does not need a GPU yet, and forest stations must detect locally and send only clips. Sending all audio over a mobile network is not realistic.

## Alert flow

If model output were sent directly, each recorder could raise a false alarm in about 1,170 windows a day. The test set has 1 false alarm in 148 windows without gunshots, or 0.68%, and a day has 172,800 windows. The 95% confidence interval is very wide, from 30 to 6,400 windows, because the test set is small. The F1 of 0.947 is still correct, but real gunshots are much rarer than in the test set.

Alerts therefore pass through five checks:

- Filter at the station. ResNet18 runs with a higher threshold than the one in model_card.json.

- Merge over time. Overlapping windows become one event, so one shot is not counted many times.

- Check again on the server. A different model listens to the clip; confidence rises when two nearby stations hear the same sound.

- The person on duty listens to the clip and confirms. Only confirmed events go to rangers.

- Record the field result. Right or wrong, it returns as training data.

Condition for removing check 4: fewer than 1 false alarm per recorder per day. Proving this needs at least 72 hours of forest audio without gunshots in which the model raises no false alarm.

Every detection uses one shared format, extended from the output of predict_audio.py:

{
  "event_id": "uuidv7",
  "region": "da-nang",
  "recorder_id": "R-014",
  "start": "2026-12-24T10:32:05.500+07:00",
  "end": "2026-12-24T10:32:06.500+07:00",
  "label": "gunshot",
  "confidence": 0.97,
  "noise_db": 41.2,
  "model": "gunshot_resnet18",
  "model_sha256": "...",
  "clip_uri": "...",
  "review": "pending",
  "is_demo": true
}

The is_demo field is mandatory, so that illustrative data never mixes with real evidence.

The ecological sensitivity score should be a public formula, not a model output. Its components are tree cover, protected areas, cumulative hydropower pressure and confirmed species. The screen shows each component, its weight and what data is missing, so developers and NGOs can argue over the same calculation.

### Event processing screen

Each event shows its current step, percentage complete and who must act next. Viewers can switch between a workflow graph and a list of seven steps, in the way Synapse presents them.

- Record

- AI listens: below the threshold, the sound is skipped

- Merge nearby windows into one event

- Human review: a false alarm is closed and kept for training

- Alert rangers; the public map updates in parallel

- Field check: if unclear, the event returns to step 4

- Close the case and lock the log

The first three steps run automatically. From step 4, the event moves on only when a person acts.

## Decision support

EcoListen should include this, under the name “decision support” rather than “AI decision making”. The system gives advice with reasons; the responsible officer decides and is accountable. A decision to build a dam or stop construction must be explainable, and the acoustic models are not yet reliable enough to decide alone.

The module has four layers:

- Blocking rules. Conditions that a score cannot trade away, such as lying inside a protected area or having no acoustic survey.

- Multi-criteria score. A public formula that shows each component and weight.

- Uncertainty. Thousands of weight sets are tried to see whether the ranking changes, following the idea of the SMAA method.

- Explanation. Prepared sentence templates. An LLM can be added to phrase results and answer questions, but it only reads computed results, must cite sources and cannot change the score.

### Da Nang: where and when to build small hydropower

Each site receives one of three recommendations: avoid first, survey more, or may proceed to appraisal. Without an on-site acoustic survey, no site can receive the third. None of the 13 projects therefore has a “green light” today.

The table shows a trial run of layers 2 and 3 on the team’s data on 24 December 2026. Projects in communes with a reserve receive “avoid first” until exact boundaries are available. A higher score means more sensitive:

| Project | MW | Score, equal weights | Range when weights change | Trial recommendation |

|---|---|---|---|---|

| Sông Tranh 1A, 1B, 1C, 1D | 91 | 0.97 | 0.94–1.00 | Avoid first |

| Nước Ta | 12 | 0.91 | 0.83–0.98 | Avoid first |

| Nước Biêu 1 | 14 | 0.86 | 0.72–0.96 | Avoid first |

| A Vương 4 | 10 | 0.76 | 0.46–0.97 | Avoid first |

| Chà Val | 10 | 0.39 | 0.10–0.78 | Survey more |

| Đăk Mi 5 | 10 | 0.36 | 0.08–0.75 | Survey more |

| Đăk Mi 6 | 10 | 0.29 | 0.02–0.68 | Survey more |

| Đăk Mi 1.1 | 13 | 0.28 | 0.02–0.66 | Survey more |

| Trà Bui | 11 | 0.28 | 0.03–0.64 | Survey more |

| Sông Tranh 5 | 30 | 0.25 | 0.02–0.57 | Survey more |

- Method: the average of three components: tree cover, whether the commune has a reserve, and the small-hydropower capacity operating or under construction in the communes involved. The range is the 5–95% interval over 20,000 random weight sets.

- What is robust: the 7 projects (127 MW) in communes with a reserve rank above the other 6 in 99.6% of weight sets. The order among those 6 is not robust, because their ranges overlap.

- What is unknown: data exists only at commune level. A project in a commune with a reserve is not necessarily inside the reserve, and the tool cannot separate the four Sông Tranh 1 projects. The score has no data on sound, landslides, river flow or resettlement.

- “When to build”: this cannot be answered yet. It needs a breeding calendar from experts, a flood-season calendar and at least one cycle of on-site recording.

The immediate use of this table is choosing where to place recorders first: Trà Tập and Nam Trà My.

### Jeju: when to pause pile driving

The starting rules come from the UK JNCC 2010 guidelines. Replace them with Korean rules once the Jeju team finds them:

| Situation | System recommendation | Who decides |

|---|---|---|

| Before pile driving | Monitor for at least 30 minutes within a radius of at least 500 m | Observer |

| Dolphins heard before the start | Delay until 20 minutes after the last detection | Site manager |

| Dolphins heard during pile driving | Recommend an immediate pause, under the team’s proposed rule | Site manager |

| High noise or lost signal | Report “cannot monitor”, never “safe” | Observer |

| Restarting | Needs both acoustic silence and visual observation | Observer |

Three limits keep this from being automated: a recall of 0.814 means about 1 in 5 segments with whistles is missed; a hydrophone cannot hear silent dolphins; and a single hydrophone cannot tell whether an animal is within 500 m.

### What each recommendation stores

{
  "recommendation_id": "uuidv7",
  "region": "da-nang",
  "subject": "project:12",
  "advice": "avoid_first",
  "blocking_rules": ["commune_has_reserve", "no_onsite_audio"],
  "score": 0.76,
  "score_range": [0.46, 0.97],
  "missing": ["onsite_audio", "landslide", "dam_location"],
  "ruleset_version": "da-nang-0.1",
  "data_snapshot": "2026-12-23",
  "decided_by": null,
  "decision": null,
  "override_reason": null,
  "is_demo": true
}

Officers may act against a recommendation, but they must record the reason, and the reason goes into the public log. After a year, comparing recommendations with field results is the only way to know whether the tool helps.

If LLM explanations are enabled: the proposal is Claude Opus 5.6 through the API, sending only figures aggregated by commune and never audio, species coordinates or personal information. This model requires the provider to retain data for 30 days. The demo should use prepared templates so that it does not depend on the network.

## Security and privacy

The largest risk is not a stolen password. It is revealing where endangered species live and recording people’s voices by accident.

| Risk | Measure |

|---|---|

| Poachers use the map to find gibbons | The public version rounds coordinates to a 0.1-degree grid (about 10 km) and delays them by 72 hours; recorder locations are never shown. The 0.1-degree level follows GBIF guidance for highly sensitive species |

| Recorders capture human voices | Speech is filtered at the station and when SD cards are imported; signs are posted; original audio is deleted on schedule |

| A fake station sends fake alerts | Each station has its own certificate (mTLS) that can be revoked individually; a replay-protection key |

| A station is stolen | Connected stations encrypt their storage with the key in a security chip, and have no read access. AudioMoth cards are treated as unencrypted |

| A developer or agency alters results | The log is append-only and hash-chained, with the hash published daily; evidence clips are protected by Object Lock |

| A user views another region’s data | Permissions are checked in the API and again by row-level security in PostgreSQL |

| Account takeover | Passkeys are mandatory for rangers, agencies and administrators; admin rights are granted per session |

| Spam reports from the community | Rate limits, file scanning, EXIF removal and review before publication |

| A model is swapped | Only signed ONNX files with the correct hash are loaded; CI/CD produces an SBOM and signs images |

| Traffic interception | TLS 1.3 with the post-quantum key exchange X25519MLKEM768, already enabled in major browsers |

| Denial of service | WAF and CDN in front; the origin server is not exposed to the Internet |

Laws to follow in Vietnam: Law 91/2025/QH15 and Decree 356/2025 took effect on 1 January 2026.

- Data breaches must be reported within 72 hours.

- Transferring personal data abroad needs an impact assessment, filed within 60 days. This applies if a server or the Korean team holds personal data from Da Nang.

- Article 32 requires telling people who are recorded in public places and keeping the recordings only as long as necessary.

The simplest way to reduce this work is to filter voices before data leaves the station and to store each country’s data in that country. This part relies on third-party summaries and has not been reviewed by a lawyer; the Jeju team needs to check Korean law.

## Folder structure and frameworks

The proposal is a monorepo, because four people edit the same event format and the same regional configuration. The Korean team’s research folder stays as it is; the app only reads its results.

ecolisten/
├── apps/
│   ├── api/                    # FastAPI, split into modules
│   │   ├── modules/
│   │   │   ├── ingest/         # receives events and clips
│   │   │   ├── alerts/         # review queue, confirmation
│   │   │   ├── sites/          # map, site comparison
│   │   │   ├── decisions/      # rules, scores, uncertainty
│   │   │   ├── reports/        # community reports
│   │   │   ├── audit/          # hash-chained log
│   │   │   └── identity/       # people, organisations, roles, areas
│   │   └── core/               # configuration, DB, security
│   ├── worker/                 # ONNX inference, event merging
│   ├── publisher/              # generalises coordinates, builds PMTiles
│   └── edge/                   # program on connected stations
├── frontend/
│   ├── web/                    # Next.js PWA: residents, developer and admin sites
│   │   └── messages/           # vi.json, en.json, ko.json
│   └── e2e/                    # Playwright
├── packages/
│   ├── schemas/                # JSON Schema -> Pydantic, TypeScript
│   └── audio_core/             # preprocessing shared by training and inference
├── configs/
│   ├── regions/{da-nang,jeju}.json
│   └── rulesets/{da-nang,jeju}-0.1.json
├── models/
│   ├── registry.json           # hashes, versions, download location
│   └── cards/                  # model_card.json for each model
├── data/
│   ├── sample/                 # small data cleared for publication
│   └── README.md               # sources, licences, how to download
├── research/                   # danang-forest-acoustics, jeju-*
├── migrations/                 # Alembic
├── infra/{docker,k8s,terraform}/
├── tests/{unit,integration,load}/
├── reports/evaluation/         # evaluation results by date
├── docs/{adr,architecture,api,security,deployment}/   # in English
├── .github/workflows/
├── docker-compose.yml
├── Makefile  README.md  CONTRIBUTING.md  BACKLOG.md
└── DATA_BOUNDARY.md  .env.example

| Folder | Frameworks and tools | Demo on 29 December |

|---|---|---|

| apps/api | FastAPI, Pydantic, SQLAlchemy, Alembic, uv | Yes: sites, alerts, decisions |

| apps/api/modules/decisions | NumPy, rules written in JSON | Yes, with 13 projects |

| apps/worker | ONNX Runtime, SoundFile, NATS client | Called directly from the API, no queue yet |

| apps/publisher | GeoPandas, DuckDB, Tippecanoe | Run once by hand |

| apps/edge | Python, ONNX Runtime on Raspberry Pi | Not yet |

| frontend/web | Next.js, TypeScript, Tailwind CSS, MapLibre GL, TanStack Query, next-intl (Vietnamese, English, Korean) | Yes, in all three languages |

| research | PyTorch, torchaudio, scikit-learn, Jupyter | Unchanged |

| tests | pytest, Playwright, k6 | pytest for scores and rules |

| infra | Docker Compose, later Kubernetes, Helm, Terraform | Docker Compose only |

| CI/CD | GitHub Actions, Ruff, Trivy, Syft, Cosign | Ruff and pytest |

Four rules keep this structure tidy:

- A module never reads another module’s tables. Modules call each other through public functions, so they can be split into services later.

- Audio preprocessing is written once, in audio_core. A difference between training and inference is the hardest fault to spot in this system.

- Differences between Jeju and Da Nang live in configs, not in if statements in the code.

- Never push large .onnx files, original audio, species coordinates or .env to the repository. Model files go to GitHub Releases or object storage; the repository keeps only their hashes.

## Demo and roadmap

The demo on 29 December needs only one server and the data already available. Each later phase adds components when a specific sign appears, not before.

| Phase | Serves | What runs | Sign to move on |

|---|---|---|---|

| 0. Demo, 25–29 December | Judges | Static web on a CDN, FastAPI and ONNX on one machine, Docker Compose | A partner allows recorders to be installed |

| 1. Pilot in Trà Tập and Nam Trà My | 1,000 concurrent users, about 20 recorders | At least 2 API pods, PostgreSQL with a standby, queue, 1 worker, Keycloak | API CPU above 60%, or a backlog longer than 5 minutes |

| 2. Two regions | 1 million accounts, several hundred recorders | Kubernetes, KEDA, read replicas, detection tables partitioned by month, a separate data region per country | A major media event, or another country joins |

| 3. Traffic surge | 1 million concurrent users | Multi-region CDN, 15–20 API pods, separate SSE, a rehearsed order for reducing load |  |

The pod count in phase 3 assumes 300 requests/s per pod. Load-test with k6 before relying on it.

Acceptance targets from phase 1: API p95 below 300 ms at 1,000 requests/s; 99.9% monthly availability; less than 60 seconds from the station sending an alert to the person on duty seeing it; at most 5 minutes of data lost and recovery within 1 hour.

### Achievable before 29 December

- ☐ Real map: 13 candidates, 22 plants operating, 7 under construction and tree cover by commune, from the team’s CSV files; commune boundaries from HDX or the team’s Drive

- ☐ Site comparison screen with each score component and a “missing data” label

- ☐ Play a clip from a phone; the computer records it with its microphone and takes the event through seven steps

- ☐ Alert flow with data labelled “demo”

- ☐ Switch between Jeju and Da Nang

- ☐ Interface in Vietnamese, English and Korean

When presenting, say clearly which parts really run and which are design. “We measured about 31 recorders per CPU core” is more convincing than “supports 1 million users”, because the second has not been tested.

### A phone and a computer instead of a recording station

A phone plays the clip and the computer’s microphone acts as the recording station. This proves that the whole flow runs live without buying hardware. It does not prove accuracy in the forest, because the phone speaker, room echo and microphone all change the sound.

- Use clips that were not used for training. Sources: Chư Mom Ray gunshots and gibbon calls, both CC BY 4.0.

- Turn it into numbers. Play equal numbers of clips with and without the target sound. Record hits, misses and false alarms, then report them with the room conditions.

- Until the models are available, the demo uses a loudness threshold. It only knows that there was a sudden noise, and reaches an F1 of just 0.43 on gunshots.

- Keep a fallback. The sample-event button uses synthetic sound, in case the hall is too noisy.

## Open decisions

- The Korean team adds the models/ folder to the repository. Without it, the microphone demo detects only loud noises, not gunshots or gibbon calls.

- Drop chainsaws from the demo, or train with FSC22? Proposal: drop them, because only five days remain.

- Who confirms alerts? Proposal: the forest management board; ask during local interviews.

- Weights of the sensitivity score. Proposal: equal weights in the demo, clearly marked as provisional.

- Who approves each region’s decision rules? Proposal: a group of regulators, NGOs and researchers; developers may comment but cannot edit.

- Korean rules on pausing pile driving when dolphins are present. The Jeju team needs to check them to replace the UK starting rules.

- Vietmap key and quota. Reuse the Synapse key or create one for EcoListen? Proposal: create a separate key to keep the quotas apart.

- Base map for Jeju. The Korean team proposes a source; the names of seas and islands on it also need checking before it is shown.

- Who reviews the Korean interface text? Proposal: a Korean team member, before 29 December.

## Sources

Accessed on 24 December 2026. Code and experiment data: danang-forest-acoustics. Other sources are linked where they are used. The Đồng Nai bird data (WABAD) should be used non-commercially only, according to the team’s licence note.
