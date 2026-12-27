# Exported models for the app (Listening Before Building)

Two detectors trained in our experiments. Each one answers a single yes/no question about a short piece of audio.

| File | Detects | Trained on | Score |
|---|---|---|---|
| `gunshot_resnet18.onnx` / `.pt` | Gunshot (hunting threat) | Chu Mom Ray National Park, Vietnam (Vu et al. 2024) | Test F1 0.947 (18 of 19 gunshots found, 1 false alarm in 148 negatives). Cross-validation F1 0.920 |
| `gibbon_resnet18.onnx` / `.pt` | Northern yellow-cheeked gibbon call | Dakrong Nature Reserve, Vietnam (Clink et al. 2024) | Cross-validation F1 0.906 |

`.onnx` and `.pt` (TorchScript) hold the same model and give the same numbers. Use whichever your tools prefer.
Thresholds and scores are also in `model_card.json`.

## Pipeline

audio clip -> spectrogram image (128 x 128) -> ResNet18 (ImageNet pretrained, fine-tuned) -> probability of the target sound

| | Gunshot model | Gibbon model |
|---|---|---|
| Audio | mono, resampled to 16 kHz | mono, resampled to 8 kHz |
| Window | 1 second | 12 seconds |
| Spectrogram | 0-8 kHz, FFT 512, hop 125 samples, dB scale, top 80 dB | 0-4 kHz, FFT 512, hop 188 samples, dB scale, top 80 dB |
| Image | scaled to 0..1, resized to 128 x 128, low frequency at the bottom | same |
| Decision threshold | 0.90 | 0.30 |

## Model input and output

- Input `spectrogram`: float32, shape `[N, 1, 128, 128]`, values 0..1 (one image per window)
- Output `logit`: float32, shape `[N]`. Confidence = sigmoid(logit) = 1 / (1 + exp(-logit))
- A window counts as a detection when confidence >= threshold

## Output format for the app

`scripts/predict_audio.py` turns one audio file into this JSON (see `examples/`):

```json
{
 "file": "gunshot_20190722_030000_1_.wav",
 "duration_s": 5.55,
 "model": "gunshot_resnet18",
 "threshold": 0.9,
 "detections": [
  {"start": 2.0, "end": 3.0, "label": "gunshot", "confidence": 1.0, "detected": true}
 ]
}
```

`start` and `end` are seconds from the beginning of the file. Windows overlap by half (hop 0.5 s for gunshot, 6 s for gibbon).
With `--all` the file also lists windows below the threshold (`"detected": false`).

For the mock-up app, reading these JSON files is enough. No server or API is needed.

## Limits

- Each model knows one sound only. Run both models on the same audio to get both labels.
- The models were trained on small datasets from two sites (87 gunshot clips, 52 gibbon clips). They are a proof of concept, not a field-ready product.
- The gibbon model has no separate test set. Its honest score is the cross-validation F1 0.906. The example gibbon clips in `examples/` come from the training data.
- Bird species (Experiment 2) are not exported, because that result was weak.
