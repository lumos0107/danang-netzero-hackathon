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

## Sources and limits

Noncommercial hackathon prototype. See [evaluation notes](EVALUATION.md) for measured results and limitations. Keep the model files, configuration, and credits together. No new training audio is bundled. The experimental UrbanSound8K and Engine05 weights are excluded. See credits for the team model card, bird scope, FSC22, ESC-50 and K02. Additional training material includes Vikiru et al., Kenya Forest Sounds Dataset, https://zenodo.org/records/21443074 (CC BY 4.0), resampled excerpts used for training, and Vietnam background clips for the earlier engine experiment. Rights for third-party material and the experimental models remain unconfirmed for broader reuse. The credits describe the original experiments and some filenames and commands there refer to training workspaces. Use the commands above for this build.
