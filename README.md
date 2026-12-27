# EcoListen

**AI acoustic monitoring for forests around renewable energy projects in Da Nang, Vietnam.**

EcoListen analyses forest sound recordings and flags sounds that may matter near a renewable energy
project: chainsaws, engines and generators, gunshots, gibbon songs and bird calls. Every detection is a
candidate for a person to review, not a conclusion. EcoListen is the hackathon project of Team #4
"Xin Chào 안녕" at the Da Nang Global Net-Zero Hackathon 2026.

- **AI demo:** [danang-forest-acoustics/ecolisten-demo](danang-forest-acoustics/ecolisten-demo/) runs
  offline on a WAV file and writes a JSON report.
- **Frontend demo (mockup):** <https://thuyduong115.github.io/ecolisten/en/report/>
- **Integration guide:** [Python, FastAPI and React](danang-forest-acoustics/ecolisten-demo/README.md#integration-guide)
- **Evaluation:** [results and limitations](#evaluation-and-limitations)

> **Current state (December 2026).** The AI models run locally and produce a JSON report. The frontend
> is a mockup that uses sample data and is not yet connected to these models. None of the models has been
> validated with recordings from Da Nang.

## Contents

- [Da Nang Global Net-Zero Hackathon 2026](#da-nang-global-net-zero-hackathon-2026)
- [Background and problem](#background-and-problem)
- [Forests, renewable energy and net zero](#forests-renewable-energy-and-net-zero)
- [Project goals](#project-goals)
- [Project status](#project-status)
- [Key features](#key-features)
- [System architecture](#system-architecture)
- [How the AI analysis works](#how-the-ai-analysis-works)
- [AI models](#ai-models)
- [Technology and development environment](#technology-and-development-environment)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Integration guide](#integration-guide)
- [Evaluation and limitations](#evaluation-and-limitations)
- [Data sources and licenses](#data-sources-and-licenses)
- [Previous research](#previous-research)
- [Future work](#future-work)
- [Team](#team)
- [License](#license)

## Da Nang Global Net-Zero Hackathon 2026

The Da Nang Global Net-Zero Hackathon 2026 (JNU–VKU CoLab Global Net-Zero Hackathon) is a collaboration
between Jeju National University (JNU, Korea) and the Vietnam–Korea University of Information and
Communication Technology (VKU, Da Nang). Each team brings together students from both universities. The
teams choose a net-zero problem that Jeju and Da Nang have in common, in energy, resource circulation or
the environment, and develop an AI or digital solution. After online meetings and mentoring, the teams
build and present their prototypes in Da Nang in December 2026.

EcoListen is the project our team selected for the hackathon.

## Background and problem

Net zero requires a large expansion of renewable electricity, and some of the sites chosen for new plants
have high natural value. In Da Nang, the city's plan 417/KH-UBND (August 2026) sets 373 MW as the ceiling
for additional small hydropower in 2026–2030. It lists 13 candidate projects totalling 211 MW that are
under review, and gives the commune of each project but no dam coordinates. In the team's map analysis,
the 11 communes named for these candidates have a median tree cover of 92%, compared with 61% for the
other 82 communes of the city (ESA WorldCover 2021; see the
[research branch](https://github.com/lumos0107/danang-netzero-hackathon/blob/research/forest-acoustics/danang-forest-acoustics/research/README.md)).

The problem EcoListen addresses:

- Information about wildlife at a site is usually collected late, in short one-off surveys.
- Once construction starts, there is usually no continuous record of what happens in the surrounding
  forest, such as tree cutting, machinery, hunting or the loss of sensitive species.
- Companies, authorities, conservation groups and residents often lack shared, checkable evidence when
  they disagree about a project.

Passive acoustic monitoring can fill part of this gap. Recorders work day and night and capture both human
activity and wildlife. The bottleneck is listening to thousands of hours of audio. EcoListen uses AI to
point people to the short parts of a recording that deserve their attention.

## Forests, renewable energy and net zero

- Renewable energy cuts emissions by replacing fossil power. Forests store carbon in trees and soil and
  continue to absorb it. Clearing forest for reservoirs, roads and construction sites releases part of that
  carbon and removes a sink, which works against the purpose of the new plant.
- The same forests hold biodiversity that cannot be replaced once it is lost.
- EcoListen aims to help renewable energy and forest protection move forward together. By documenting
  what lives near a project and what happens there, it can give planners and operators evidence to avoid
  sensitive places and to notice problems early.
- EcoListen does not estimate carbon savings or avoided emissions, and this repository makes no such claim.

## Project goals

1. Flag possible threat sounds in forest recordings (chainsaw, engine or generator, gunshot) for human review.
2. Document signs of sensitive wildlife, such as gibbon songs and bird species, as supporting evidence.
3. Produce a simple JSON report that web and mobile apps can display.
4. Run offline on an ordinary laptop, without a server, account or API key.
5. State clearly what each model can and cannot show.

## Project status

| Component | Status | Notes |
|---|---|---|
| Local inference package with six ONNX models | Implemented | [ecolisten-demo](danang-forest-acoustics/ecolisten-demo/) |
| Chainsaw and engine or generator detectors | Implemented, default mode | Evaluated on small internal test sets |
| Gunshot and gibbon detectors | Experimental (`--experimental`) | Metrics come from earlier team experiments |
| Bird species pilot (Dong Nai data) | Experimental (`--experimental`) | Exploratory results only |
| JSON report format and sample report | Implemented | [sample_report.json](danang-forest-acoustics/ecolisten-demo/sample_report.json) |
| Python, FastAPI and React integration examples | Implemented as documented examples | [Integration guide](danang-forest-acoustics/ecolisten-demo/README.md#integration-guide) |
| Web frontend | Mockup with sample data | Not connected to the models |
| Recordings and validation in Da Nang | Planned | No field recordings yet |
| Connecting the models to the web application | Planned | |
| Field pilot with acoustic recorders | Planned | |

## Key features

- One command analyses a WAV recording on a CPU, offline.
- Six models cover five tasks: chainsaw, engine or generator, gunshot, gibbon and bird species.
- Each detection has a label, start and end time in seconds, and a model score.
- Each model reports its state (`ok`, `too_short` or `disabled`), so an empty result is not confused with
  a model that did not run.
- Windows overlap by half, and a final window is aligned to the end of the file, so the end of a
  recording is not skipped.
- The JSON report can be imported directly by a frontend. A real sample report is included.
- Examples show how to call the analysis from Python, through a local FastAPI endpoint and from React.

## System architecture

Solid lines work today with the code in this repository. Dashed lines are planned.

```mermaid
flowchart LR
    REC["Acoustic recorders<br/>(planned)"] -.-> WAV["PCM WAV recording"]
    WAV --> AN["analyze.py<br/>six ONNX models on CPU"]
    API["Local FastAPI example<br/>POST /analyze, optional"] --> AN
    AN --> REP["report.json<br/>detections, status, birds"]
    REP --> VIEW["React report viewer<br/>(integration example)"]
    REP -.-> UI["EcoListen web frontend<br/>(mockup, connection planned)"]
    UI -.-> REV["Human review of<br/>real detections"]
```

- **Inference package** ([ecolisten-demo](danang-forest-acoustics/ecolisten-demo/)): Python modules and
  ONNX weights. No network access is needed.
- **Report** (`report.json`): the contract between the AI and any interface. Its fields are described in
  the [demo README](danang-forest-acoustics/ecolisten-demo/README.md#reading-the-report).
- **Integration examples**: a React report viewer and an optional FastAPI endpoint for WAV uploads on one
  computer. The API example has no authentication and is meant for localhost only.
- **Web frontend**: the EcoListen web application on the
  [`application`](https://github.com/lumos0107/danang-netzero-hackathon/tree/application) branch,
  developed by Tran Thi Thuy Duong. The public mockup runs on sample data with a simple loudness
  threshold in place of these models. It does not read EcoListen reports yet.

## How the AI analysis works

```mermaid
flowchart LR
    A["WAV file"] --> B["Read, mix to mono,<br/>resample to 16 kHz"]
    B --> C["Overlapping windows<br/>step = half a window"]
    C --> D["Spectrogram features"]
    D --> E["ONNX model on CPU"]
    E --> F["Score = sigmoid of output"]
    F --> G{"Score at or above<br/>threshold?"}
    G -->|yes| H["Detection window"]
    G -->|no| I["Not reported"]
    H --> J["report.json"]
```

1. **Read.** `wave_read.py` reads a PCM WAV file, mixes the channels to mono and resamples to 16 kHz.
   Silent or invalid files are rejected.
2. **Cut windows.** Each detector reads fixed-length windows that overlap by half. A final window is
   aligned to the end of the file. A recording shorter than one window is reported as `too_short`.
3. **Compute features.** Chainsaw and engine or generator use a two-channel log spectrogram with 128
   frequency bands and 200 frames per 5-second window (`acoustic.py`): one channel for level and one for
   local spectral contrast. For the chainsaw model the audio is first limited to 0–4 kHz. Gunshot and
   gibbon use a 128 x 128 dB spectrogram image. The bird pilot uses per-second features of each 60-second
   block (`birds/features.py`).
4. **Score.** ONNX Runtime runs the model on the CPU, and the score is the sigmoid of the model output.
   Scores rank windows but are not calibrated probabilities: a score of 0.9 does not mean 90% accuracy.
5. **Decide.** Non-silent windows with a score at or above the model's threshold become detections.
   Overlapping windows with the same label can belong to one sound event, so frontends should merge them
   for display.
6. **Birds.** Each complete 60-second block goes through both bird models. Their outputs are averaged,
   calibrated and compared with a threshold for each species. A partial final block is skipped.
7. **Report.** The result is written as JSON with `detections`, `status`, `birds` and `models`.

A shortened example from [sample_report.json](danang-forest-acoustics/ecolisten-demo/sample_report.json):

```json
{
  "file": "example.wav",
  "duration_s": 60.0,
  "mode": "noncommercial_research_demo",
  "detections": [
    {"start": 2.5, "end": 7.5, "label": "chainsaw", "detected": true, "confidence": 0.99883}
  ],
  "status": {
    "chainsaw": {"state": "ok", "threshold": 0.6, "window_s": 5},
    "engine_generator": {"state": "ok", "threshold": 0.87, "window_s": 5},
    "gunshot": {"state": "disabled"}
  },
  "birds": []
}
```

## AI models

All six models were trained in PyTorch and exported to ONNX. They are stored as regular Git files in
[ecolisten-demo](danang-forest-acoustics/ecolisten-demo/), about 103 MB in total.

| Task | File | Model | Input | Window and step | Threshold | Mode |
|---|---|---|---|---|---|---|
| Chainsaw | `chainsaw.onnx` | CNN, about 0.97 M parameters (version FP_mixed) | 16 kHz audio limited to 0–4 kHz, two-channel log spectrogram, 128 x 200 | 5 s, 2.5 s | 0.60 | Default |
| Engine or generator | `engine_generator.onnx` | CNN, about 1.6 M parameters (version v04) | 16 kHz audio, two-channel log spectrogram, 128 x 200 | 5 s, 2.5 s | 0.87 | Default |
| Gunshot | `gunshot.onnx` | ResNet18, ImageNet-pretrained and fine-tuned, about 11.2 M parameters | 16 kHz audio, 0–8 kHz spectrogram image, 128 x 128 | 1 s, 0.5 s | 0.90 | Experimental |
| Gibbon | `gibbon.onnx` | ResNet18, about 11.2 M parameters | 8 kHz audio, 0–4 kHz spectrogram image, 128 x 128 | 12 s, 6 s | 0.30 | Experimental |
| Bird species (pilot) | `birds/birds.onnx`, `birds/regional/birds.onnx` | Two CNNs, about 0.39 M parameters each, outputs averaged | 16 kHz audio, per-second features of a 60-second block | 60 s blocks | One per species (36 species) | Experimental |

How to present each result:

| Label | Show it as | It does not establish |
|---|---|---|
| `chainsaw` | Possible chainsaw sound | Illegal logging |
| `engine_generator` | Possible engine or generator sound | Excavation, construction or any specific activity |
| `gunshot` | Possible gunshot (experimental) | Hunting. Forestry noise can trigger it. Do not use it for safety decisions. |
| `gibbon` | Possible gibbon song (experimental) | Presence or numbers of gibbons at a Da Nang site |
| `birds` | Possible species in a 60-second block (experimental) | A biodiversity score or a ranking of Da Nang sites |

## Technology and development environment

| Area | Tools |
|---|---|
| AI inference | Python 3.12 or 3.14, NumPy, SciPy, ONNX Runtime (CPU) |
| Model training | PyTorch, models exported to ONNX |
| Integration examples | FastAPI, Uvicorn and python-multipart (local API), React (report viewer) |
| Web frontend (`application` branch) | Next.js, FastAPI, PostgreSQL, MapLibre, Docker Compose, GitHub Pages for the static mockup |

The AI demo and its integration examples were checked on Windows 11 with Python 3.14, NumPy 2.4,
SciPy 1.18 and ONNX Runtime 1.31.

## Repository structure

```text
.
├── README.md                          Project overview (this file)
├── danang-forest-acoustics/           EcoListen project
│   ├── README.md                      Folder guide
│   ├── 1_Proposal_Draft.pdf           Original proposal (December 2026)
│   ├── 2_Listening_Before_Building_Plan_EN.pdf
│   ├── 2_Listening_Before_Building_Plan_KR.pdf
│   └── ecolisten-demo/                Local AI demo
│       ├── README.md                  How to run it, report format, integration guide
│       ├── EVALUATION.md              Evaluation results and limitations
│       ├── analyze.py                 Command-line entry point and analyze() function
│       ├── acoustic.py                Spectrogram features for chainsaw and engine or generator
│       ├── wave_read.py               WAV reading and resampling
│       ├── chainsaw.onnx
│       ├── engine_generator.onnx
│       ├── gunshot.onnx
│       ├── gibbon.onnx
│       ├── birds/                     Bird pilot: two ONNX models, config.json, features.py, predict.py
│       ├── credits/                   Model card, dataset credits and licenses
│       ├── requirements.txt
│       └── sample_report.json
└── jeju-offshore-wind-dolphins/       Previous research (Jeju)
```

Branches:

| Branch | Contents |
|---|---|
| `main` | This overview, the EcoListen AI demo, project documents and previous research |
| [`application`](https://github.com/lumos0107/danang-netzero-hackathon/tree/application) | EcoListen web application (Next.js frontend, FastAPI backend), with its own history |
| [`research/forest-acoustics`](https://github.com/lumos0107/danang-netzero-hackathon/tree/research/forest-acoustics) | First experiments: map analysis, gunshot, gibbon and bird experiments, model export scripts |

## Getting started

Requirements: Python 3.12 or 3.14 and a PCM WAV recording of at least 5 seconds (60 seconds for the bird
pilot). The clone is over 100 MB because the model weights are stored in Git.

```sh
git clone https://github.com/lumos0107/danang-netzero-hackathon.git
cd danang-netzero-hackathon/danang-forest-acoustics/ecolisten-demo

python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS or Linux: source .venv/bin/activate

python -m pip install -r requirements.txt

# Default detectors: chainsaw and engine or generator
python analyze.py recording.wav --out report.json

# Also run the experimental gunshot, gibbon and bird models
python analyze.py recording.wav --experimental --out research.json
```

Replace `recording.wav` with the path to your own file. To try a frontend without running the models,
open [sample_report.json](danang-forest-acoustics/ecolisten-demo/sample_report.json).

## Integration guide

The [demo README](danang-forest-acoustics/ecolisten-demo/README.md#integration-guide) explains how to
connect EcoListen to other software:

- [Call `analyze()` directly from Python](danang-forest-acoustics/ecolisten-demo/README.md#1-call-python-directly)
- [Run an optional local FastAPI backend for WAV uploads](danang-forest-acoustics/ecolisten-demo/README.md#2-optional-local-fastapi-backend)
- [Display a report in React, from a JSON file or a WAV upload](danang-forest-acoustics/ecolisten-demo/README.md#3-display-a-report-in-react)

GitHub Pages serves static files only and cannot run the Python models. A static site can display a JSON
report. Live analysis needs Python running locally.

## Evaluation and limitations

Use these results for discussion of the prototype only. The full notes are in
[EVALUATION.md](danang-forest-acoustics/ecolisten-demo/EVALUATION.md).

**Default detectors.** The internal test split was reused for model comparisons, and each task has only
57 clips.

| Model | Threshold | TP | FP | FN | TN | Accuracy | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chainsaw FP_mixed | 0.60 | 10 | 4 | 5 | 38 | 84.2% | 66.7% | 69.0% |
| Engine or generator v04 | 0.87 | 7 | 0 | 6 | 44 | 89.5% | 53.8% | 70.0% |

- On a separate 62-clip engine check, v04 flagged 14 of 20 positives and 7 of 42 comparison clips. The
  zero false positives in the table do not generalise.
- For chainsaws at Sikosuo, Finland, 9 recordings from one site gave 69 hits in 76 provisional positive
  windows and 13 flags in 58 comparison windows. These labels still need independent human review, and the
  material was used to compare models, so it is not a blind test.

**Experimental detectors.** These figures come from the team's earlier experiments
([credits/model_card.json](danang-forest-acoustics/ecolisten-demo/credits/model_card.json)) and were not
measured again for this package.

| Model | Data | Result |
|---|---|---|
| Gunshot, ResNet18 | Chu Mom Ray National Park, Vietnam (Vu et al. 2024) | Test F1 0.947 (18 of 19 gunshots found, 1 false alarm in 148 negatives); 5-fold cross-validation F1 0.920 |
| Gibbon, ResNet18 | Dakrong Nature Reserve, Vietnam (Clink et al. 2024) | Cross-validation F1 0.906. There is no separate test set. |
| Bird species pilot | WABAD, Dong Nai, Vietnam | Exploratory only. See [credits/bird_pilot.md](danang-forest-acoustics/ecolisten-demo/credits/bird_pilot.md). |

**Limitations.**

- Performance in Da Nang and Quang Nam forests is unknown. No model has been tested on recordings from
  there.
- Event recall and false alarms per verified hour without the target sound have not been measured.
- Test sets are small and come from a few sites.
- Scores are model scores, not calibrated probabilities.
- A chainsaw detection does not establish illegal logging. An engine or generator detection does not
  establish excavation or construction.
- The gunshot model can trigger on forestry noise. None of the signals should be used for safety
  decisions.
- The bird pilot was built on Dong Nai recordings and should not be used to rank Da Nang sites.

## Data sources and licenses

| Material | Source | License or terms |
|---|---|---|
| Chainsaw recordings | Stefanakis & Astaras (2022), [doi:10.5281/zenodo.5824433](https://doi.org/10.5281/zenodo.5824433) | CC BY 4.0 |
| Kenya Forest Sounds Dataset | Vikiru et al., [doi:10.5281/zenodo.21443074](https://doi.org/10.5281/zenodo.21443074) | CC BY 4.0 |
| FSC22 forest sound dataset | See [credits/FSC22.txt](danang-forest-acoustics/ecolisten-demo/credits/FSC22.txt) | CC0 1.0 |
| ESC-50 environmental sounds | Piczak (2015), see [credits/ESC50.md](danang-forest-acoustics/ecolisten-demo/credits/ESC50.md) | CC BY-NC 3.0 |
| Gunshot recordings, Chu Mom Ray National Park | Vu et al. (2024), [doi:10.5281/zenodo.13893977](https://doi.org/10.5281/zenodo.13893977) | CC BY 4.0 |
| Gibbon recordings, Dakrong Nature Reserve | Clink et al. (2024), [doi:10.5281/zenodo.12706803](https://doi.org/10.5281/zenodo.12706803) | CC BY 4.0 |
| Bird recordings, Dong Nai (WABAD) | [doi:10.5281/zenodo.17293588](https://doi.org/10.5281/zenodo.17293588) | CC BY 4.0 |
| Sample report audio | Sounds of Changes recording 4118, Sikosuo, Finland (Werstas, Antti Makkonen) | CC BY 4.0, audio not included |

Further details are in [credits/](danang-forest-acoustics/ecolisten-demo/credits/) and the
[demo README](danang-forest-acoustics/ecolisten-demo/README.md#sources-and-limits), which also mentions
the Vietnam background clips used in an earlier engine experiment. No training audio is included in this
repository.

EcoListen is a noncommercial hackathon prototype. ESC-50 is licensed for noncommercial use only. Rights
for third-party material and for the experimental models have not been confirmed for broader reuse.

## Previous research

**[AI-based Criteria for Coexistence of Offshore Wind and Indo-Pacific Bottlenose Dolphins in Jeju](jeju-offshore-wind-dolphins/)**
by Team Gaeseon (Ko Seunghyeon), AI Convergence Colloquium Capstone Design, Jeju National University, Fall 2026.

The study recorded dolphin sounds with hydrophones, detected whistles with a transfer-learning CNN on
spectrograms and combined the detections with citizen sightings and vessel positions (AIS) to map dolphin
habitat near planned offshore wind farms. On public dolphin recordings the CNN reached F1 0.85, compared
with 0.49 for a loudness-based method.

EcoListen applies the same idea to Da Nang's forests: listen to the place where energy infrastructure is
planned, and use spectrogram models to find the sounds that matter. The original EcoListen proposal
documents are in [danang-forest-acoustics](danang-forest-acoustics/).

## Future work

These items are planned and have not been done yet.

- Record in Da Nang and Quang Nam forests and keep new continuous recordings, separated by site, date and
  original take, as a held-out field test set.
- Have two listeners mark events and confirmed absence independently, then measure event recall and false
  alarms per verified hour. Fix thresholds and the event matching rule before testing.
- Connect the models to the web application so that detections enter its human review flow.
- Run a field pilot with low-cost acoustic recorders near project sites.
- Train or adapt the wildlife models with local data, and reduce gunshot false alarms caused by forestry
  noise.
- Confirm the rights for third-party data and models, and choose a license for the code.

## Team

EcoListen is developed by Team #4 "Xin Chào 안녕".

| Member | University | Major | GitHub |
|---|---|---|---|
| Tran Thi Thuy Duong | VKU, Da Nang | Software Engineering | [@thuyduong115](https://github.com/thuyduong115) |
| Trinh Duong Giang | VKU, Da Nang | Computer Engineering | [@TrinhDuongGiang](https://github.com/TrinhDuongGiang) |
| Kang Seungjun | JNU, Jeju | Computer Engineering | [@lumos0107](https://github.com/lumos0107) |
| Ko Seunghyeon | JNU, Jeju | Computer Education | [@seunghyko](https://github.com/seunghyko) |

The web application on the `application` branch was developed by Tran Thi Thuy Duong. The Jeju dolphin
study in [Previous research](#previous-research) was carried out by Ko Seunghyeon.

## License

No license has been chosen for the code in this repository yet. Datasets and models keep the terms of
their sources, listed in [Data sources and licenses](#data-sources-and-licenses).
