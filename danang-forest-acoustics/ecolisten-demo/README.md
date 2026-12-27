# EcoListen local audio demo

For frontend integration, load sample_report.json directly. It contains predictions for the first minute of Sounds of Changes recording 4118 from Sikosuo, Finland (Werstas, Antti Makkonen, CC BY 4.0). The source audio is omitted. This example comes from the full team build, which lists additional disabled models.

## Run locally

For the noncommercial hackathon simulation, get EcoListen_Handoff.zip from the team. Either run that complete build or copy just chainsaw.onnx and engine_generator.onnx next to this script. Keep the credits from the team package. Weights are distributed privately while redistribution rights are reviewed.

Use Python 3.12 or 3.14 and a non-silent PCM WAV of at least five seconds. Run in this directory.

```sh
python -m pip install -r requirements.txt
python analyze.py recording.wav --out report.json
```

## Connect the frontend

Import report.json with a local file picker. No server or API key is required. GitHub Pages can display imported results. Inference runs separately in Python.

- Check status[label].state first. Only ok means that model ran. Treat disabled and too_short as unavailable.
- Plot detections by label, start and end in seconds. Merge overlapping windows of the same label for display. Windows span 5 seconds with a 2.5-second step and a final end-aligned window.
- Show confidence as a model score. A score of 0.9 does not imply 90% accuracy. Empty results mean no window crossed the threshold.
- Label chainsaw as possible chainsaw sound and engine_generator as possible engine or generator sound. Neither establishes illegal logging, excavation, or site suitability.

See [evaluation notes](EVALUATION.md) before quoting results.
