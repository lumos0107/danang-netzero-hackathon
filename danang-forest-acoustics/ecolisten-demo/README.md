# EcoListen | Local demo for the Da Nang team

Clone the repository or extract the full archive. Open danang-forest-acoustics/ecolisten-demo and run these commands here. All six ONNX files are included. No separate model download is needed. Replace recording.wav with the path to your own file. Use Python 3.12 or 3.14 and a PCM WAV recording of at least 5 seconds. No API key or server is needed for inference.

```sh
python -m pip install -r requirements.txt
python analyze.py recording.wav --out report.json
```

For a quick frontend test, use sample_report.json. This is a real prediction on the first minute of Sounds of Changes recording 4118, Sikosuo, Finland (Werstas, Antti Makkonen, CC BY 4.0). The example contains no source audio. The application can read the JSON locally or import it through a file picker. The website itself has not been modified.

## Reading the report

- detections contains only windows that passed the threshold. start and end are in seconds. confidence is a model score. Window scores are not calibrated probabilities. Overlapping hits can belong to one event. Merge overlapping windows of the same label when drawing timeline markers.
- chainsaw uses FP_mixed at 0.60. engine_generator uses v04 at 0.87. Both use 5-second windows with a 2.5-second step and a final aligned window. An engine sound cannot establish that someone is digging. A chainsaw alert cannot establish illegal logging.
- Check status before interpreting empty results. disabled and too_short mean no result. Report detections as possible sounds for human review. No site coordinates, carbon impacts or hydropower suitability are inferred.
- The optional command below runs the team's gunshot and gibbon models and the Dong Nai bird pilot. Wildlife models have no Da Nang validation. Gunshot can trigger on forestry noise. Do not use these signals for safety decisions.

```sh
python analyze.py recording.wav --experimental --out research.json
```

Gunshot needs 1 second, gibbon 12 seconds. Birds use complete 60-second blocks and report a list of possible species. A partial final block is skipped. The app uses the local team's spectrogram recipe for gunshot and gibbon. Source-model metrics in credits describe earlier experiments only.

## Integration guide

For a GitHub Pages demo, start with the React file picker below and select `sample_report.json`. To analyze new recordings, use the command above or the Python function. The optional FastAPI example is for a locally running frontend. GitHub Pages serves static files and cannot run the Python model.

### 1. Call Python directly

Extract the complete folder first. Keep the six ONNX files, Python modules and `birds/` directory in their original locations. Install the requirements once. This is a folder of Python modules. It has no `pip install .` entry point. Save the following as `run_demo.py` beside `analyze.py`, place your WAV there and run `python run_demo.py` from that directory.

```python
from analyze import analyze

report = analyze("recording.wav")
print(report["status"])
for hit in report["detections"]:
    print(hit["label"], hit["start"], hit["end"], hit["confidence"])
```

The return value is a Python dictionary. To include experimental detectors, call `analyze("recording.wav", experimental=True)`. Bird results appear separately in `report["birds"]`. Use a full 60-second recording for a bird prediction. A silent or invalid file may raise an exception.

### 2. Optional local FastAPI backend

Skip this section for JSON file import. To try live WAV uploads on your own computer, install the extra packages and save the code below as `api.py` next to `analyze.py`. This example uses the default detectors.

```sh
python -m pip install fastapi uvicorn python-multipart
```

```python
from pathlib import Path
from tempfile import NamedTemporaryFile
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from analyze import analyze

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)

@app.post("/analyze")
def predict(audio: UploadFile):
    name = Path(audio.filename or "").name
    if not name.lower().endswith(".wav"):
        raise HTTPException(415, "Choose a PCM WAV file")
    limit = 20 * 1024 * 1024
    data = audio.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "Use a WAV file up to 20 MiB")
    if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise HTTPException(422, "Invalid WAV header")
    with NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        path = Path(tmp.name)
    try:
        path.write_bytes(data)
        report = analyze(path)
        report["file"] = name
        return report
    except (ValueError, EOFError) as exc:
        raise HTTPException(422, "Check the WAV format and audio level") from exc
    finally:
        path.unlink(missing_ok=True)
```

Start the local server and leave the terminal open.

```sh
python -m uvicorn api:app --host 127.0.0.1 --port 8000
```

Open [the interactive API docs](http://127.0.0.1:8000/docs), select **POST /analyze**, then **Try it out**. Choose a WAV for the `audio` field and click **Execute**. The response has the same structure as `report.json`. Use trusted local files only. This example has no authentication. Keep it on localhost. If your frontend uses a different local port, update the allowed origins and restart the server.

### 3. Display a report in React

Save this as `EcoListenReport.jsx` in your React source folder. Import it with `import EcoListenReport from "./EcoListenReport.jsx"` in a component in the same directory and render `<EcoListenReport />`. Select the included sample first, then try your own report. This version reads JSON in the browser without uploading anything.

```jsx
import { useState } from "react";

export function ReportView({ report }) {
  return <section>
    <h3>{report.file}</h3>
    {["chainsaw", "engine_generator"].map(label => {
      const state = report.status[label]?.state;
      const hits = report.detections.filter(h => h.label === label);
      return <div key={label}>
        <strong>{label === "chainsaw" ? "Possible chainsaw" : "Possible engine or generator"}</strong>
        {state !== "ok" ? <p>Unavailable ({state || "unknown"})</p>
          : hits.length === 0 ? <p>No windows above threshold.</p>
          : <ul>{hits.map((h, i) =>
              <li key={i}>{h.start}–{h.end} s · score {h.confidence}</li>
            )}</ul>}
      </div>;
    })}
  </section>;
}

export default function EcoListenReport() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  async function load(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setReport(null);
    try {
      const data = JSON.parse(await file.text());
      if (typeof data?.file !== "string" || !data.status ||
          !Array.isArray(data.detections) || !data.detections.every(h =>
            typeof h?.label === "string" &&
            [h.start, h.end, h.confidence].every(Number.isFinite))) {
        throw new Error("Invalid report");
      }
      setReport(data);
    } catch {
      setError("Choose a valid EcoListen JSON report.");
    }
  }
  return <div>
    <label>Open EcoListen report <input type="file" accept=".json" onChange={load} /></label>
    {error && <p role="alert">{error}</p>}
    {report && <ReportView report={report} />}
  </div>;
}
```

For live analysis from local React, keep the same component and replace `const data = JSON.parse(await file.text());` inside `load` with the lines below. Change `accept=".json"` to `accept=".wav"` and update the label and error text for WAV uploads. The browser sets the multipart boundary automatically.

```js
const body = new FormData();
body.append("audio", file);
const response = await fetch("http://127.0.0.1:8000/analyze", { method: "POST", body });
if (!response.ok) throw new Error("Audio analysis failed");
const data = await response.json();
```

The example lists individual detection windows. Several overlapping rows can correspond to one sound. For a timeline, merge overlapping intervals within each label before drawing markers. Keep experimental detections separate.

## Sources and limits

Noncommercial hackathon prototype. See [evaluation notes](EVALUATION.md) for measured results and limitations. Keep the model files, configuration, and credits together. No new training audio is bundled. The experimental UrbanSound8K and Engine05 weights are excluded. See credits for the team model card, bird scope, FSC22, ESC-50 and K02. Additional training material includes Vikiru et al., Kenya Forest Sounds Dataset, https://zenodo.org/records/21443074 (CC BY 4.0), resampled excerpts used for training, and Vietnam background clips for the earlier engine experiment. Rights for third-party material and the experimental models remain unconfirmed for broader reuse. The credits describe the original experiments and some filenames and commands there refer to training workspaces. Use the commands above for this build.
