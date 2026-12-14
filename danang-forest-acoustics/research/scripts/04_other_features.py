"""Spectrogram images for Experiment 2 (Dong Nai birds, WABAD) and Experiment 3 (Dakrong gibbons).

Dong Nai   60 one-minute recordings, 4,541 time-stamped annotations of 61 bird species. Each recording is cut
           into sixty 1-second windows at 16 kHz. A species is 'present' in a window when one of its annotations
           overlaps the window by at least 0.2 s, or lies entirely inside it.
Dakrong    228 twelve-second clips with a file-level label (Gibbon / Noise). Two clips with identical audio and
           opposite labels are dropped (226 left). Gibbon song sits below 4 kHz, so each clip is resampled to
           8 kHz and the whole 12 s becomes one 128x128 image.
"""
import argparse, os, numpy as np, pandas as pd, soundfile as sf, torch, torch.nn.functional as F
from math import gcd
from scipy.signal import spectrogram, resample_poly
from audio_common import to_sr, cut, spec_image, SR

ap = argparse.ArgumentParser(); ap.add_argument("--dongnai"); ap.add_argument("--gibbon"); ap.add_argument("--out", required=True)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)

if a.dongnai:
    ann = pd.read_csv(os.path.join(a.dongnai, "annotations_all_60.csv")); ann.columns = ["sp", "site", "rec", "t0", "t1", "f0", "f1"]
    species = sorted(ann.sp.unique()); sp_ix = {s: i for i, s in enumerate(species)}
    recs = sorted(ann.rec.unique()); X, Y, R = [], [], []
    for rec in recs:
        x, sr = sf.read(os.path.join(a.dongnai, "Recordings", rec)); x = to_sr(x, sr)
        g = ann[ann.rec == rec]
        for s in range(60):
            lab = np.zeros(len(species), np.uint8)
            for r in g.itertuples():
                ov = min(r.t1, s + 1) - max(r.t0, s)
                if ov >= 0.2 or (r.t0 >= s and r.t1 <= s + 1):
                    lab[sp_ix[r.sp]] = 1
            X.append(spec_image(cut(x, s))); Y.append(lab); R.append(rec)
    np.savez_compressed(os.path.join(a.out, "dongnai_windows.npz"), X=np.stack(X).astype(np.float32), Y=np.stack(Y),
                        rec=np.array(R), species=np.array(species))
    print("dongnai", len(X), "windows,", len(species), "species")

if a.gibbon:
    d = pd.read_csv(os.path.join(a.gibbon, "labels.csv")); d = d[d.use_for_training == 1]
    X = []
    for r in d.itertuples():
        x, sr = sf.read(os.path.join(a.gibbon, r.source_path))
        if x.ndim > 1: x = x.mean(axis=1)
        g = gcd(sr, 8000); x = resample_poly(x, 8000 // g, sr // g).astype(np.float32)[: 12 * 8000]
        x = np.pad(x, (0, 12 * 8000 - len(x)))
        _, _, S = spectrogram(x, fs=8000, nperseg=512, noverlap=512 - 188, mode="psd")
        S = 10 * np.log10(S + 1e-12); S = np.clip(S, S.max() - 80, S.max()); S = (S - S.min()) / (S.max() - S.min() + 1e-9)
        t = torch.from_numpy(S[::-1].copy())[None, None].float()
        X.append(F.interpolate(t, size=(128, 128), mode="bilinear", align_corners=False)[0, 0].numpy())
    np.savez_compressed(os.path.join(a.out, "gibbon_clips.npz"), X=np.stack(X).astype(np.float32),
                        y=(d.raw_class == "Gibbon").values.astype(np.int64), group=d.source_recording_id.values)
    print("gibbon", len(X), "clips, positives", int((d.raw_class == "Gibbon").sum()), "recordings", d.source_recording_id.nunique())
