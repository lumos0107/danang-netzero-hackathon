# EcoListen · Dong Nai bird pilot

## Run locally
Unzip first. In a virtual environment with Python 3.12 or 3.14:

```sh
python -m pip install -r requirements.txt
python predict.py "one_minute.wav" > bird_result.json
```

Use exactly one minute of uncompressed 16-bit PCM WAV. Both ONNX graphs and config.json must stay in place. A Python backend can call predict.predict(path). A single 60-second recording is the unit of inference. Do not combine endpoints or replace the gunshot/gibbon detectors. Example JSON is for UI testing only.

- detected_count_36 counts the species shown by name. Scores are ranking aids with species-specific thresholds.
- estimated_richness_61 estimates the expert's total count, including an allowance for 25 uncommon species without dedicated outputs. It can be lower than the number of predicted names due to false positives. Display it as a separate estimate. Do not infer presence of a rare species from this number.
- This is a Dong Nai pilot. Do not use it to rank Da Nang sites or authorize construction.

## Existing detectors
Keep the original EcoListen_models.zip from Seunghyun unchanged. Its four example JSON files can drive a static demo. To run his ONNX models, use these commands from this folder with the original archive:

```sh
python run_team.py EcoListen_models.zip gunshot example.wav
python run_team.py EcoListen_models.zip gibbon example.wav
```

These are independent of the bird outputs. All 17 output rows across the four examples matched the supplied JSON using the matching WAVs. This is an interoperability check, not new accuracy evidence.

## What the results mean
Read metrics.json, recordings.csv, species.csv, predictions.csv and uncertainty.json. The comparison uses the team's published results from https://github.com/lumos0107/danang-netzero-hackathon/tree/research/forest-acoustics/danang-forest-acoustics/research/results . We did not rerun their trained classifier. The 60 names, reference counts and 36 target names match. Fold membership in the original environment was not published, so it may differ. Five folds separate whole recordings. Recordings made on the same day may cross folds. Only the predetermined target list uses full-corpus support. Inner four-fold predictions on each outer training partition fit the calibration, thresholds and ridge count model. Each held-out file was scored once without using its annotations in fitting those parameters. Several variants were examined on these data. Results are exploratory. The paired bootstrap resamples dates and does not account for retraining or model selection. A fresh field set is still needed.

## Reproduce
Use the Vietnam ZIP containing annotations_all_60.csv and Recordings/. Source: WABAD Dong Nai, https://zenodo.org/records/17293588 . Keep to noncommercial research pending rights clarification. No source audio included. For training add scikit-learn 1.9.1 and PyTorch 2.11 (CUDA recommended) and onnx. Run from a copy of this directory. The training output overwrites local files. Run the first training once, copy scores*.npz, birds.onnx and check.npy into regional/, then run the second training. To repeat evaluation alone use the supplied fold logits and regenerate features.npz.

```sh
python features.py Vietnam.zip
python regions.py Vietnam.zip
python train.py
# Copy the first run files into regional/ as described above.
python train_b.py
python evaluate.py
python check.py Vietnam.zip
```

Each model uses 16 kHz input, a 512-point FFT every 10 ms, two median-normalized views, and a convolutional head with auxiliary supervision on annotated time-frequency boxes. The two runs have independent initializations and 26 / 30 epochs. Their raw logits are averaged before calibration. Both deployable models use all 60 recordings. Replaying a training file does not yield an independent evaluation. The code is a separate implementation, not a fine-tune of the supplied non-bird detectors.
