"""Chu Mom Ray gunshot data (Vu et al. 2024, CC BY 4.0) -> 1-second windows -> spectrogram images.

Three kinds of window:
  gunshot      1.25-2.25 s of each gunshot clip. The authors cut every gunshot clip with 1.5 s of padding
               before and after the annotated shot, so the shot starts about 1.5 s into the clip.
  noise        1.0-2.0 s of each 3-second non-gunshot clip.
  pre_shot     0.0-1.0 s of each gunshot clip: background from the SAME recording, just before the shot.
               Almost all 'noise' clips come from three recordings while gunshots come from 56, so without
               this control a model could learn "which recording" instead of "is there a shot".
A fourth array, bg_pool (0.0-1.0 s of the training-split noise clips), is only used for the noise-robustness test.
"""
import argparse, os, numpy as np, pandas as pd, soundfile as sf
from audio_common import to_sr, cut, spec_image, impulsiveness_db

ap = argparse.ArgumentParser(); ap.add_argument("--data", required=True); ap.add_argument("--out", required=True)
a = ap.parse_args()
d = pd.read_csv(os.path.join(a.data, "labels.csv"), encoding="utf-8-sig")
rows, waves = [], []
for r in d.itertuples():
    x, sr = sf.read(os.path.join(a.data, r.file)); x = to_sr(x, sr)
    wins = [("gunshot", 1.25), ("pre_shot", 0.0)] if r.label == "gunshot" else [("noise", 1.0)]
    for kind, st in wins:
        rows.append(dict(file=r.file, kind=kind, y=int(kind == "gunshot"), split=r.published_split, group=r.source_time_key))
        waves.append(cut(x, st))
meta = pd.DataFrame(rows); W = np.stack(waves)
X = np.stack([spec_image(w) for w in W]).astype(np.float32)
imp = np.array([impulsiveness_db(w) for w in W], dtype=np.float32)
pool = []
for r in d[(d.label == "noise") & (d.published_split == "train")].itertuples():
    x, sr = sf.read(os.path.join(a.data, r.file)); pool.append(cut(to_sr(x, sr), 0.0))
os.makedirs(a.out, exist_ok=True)
np.savez_compressed(os.path.join(a.out, "gunshot_windows.npz"), X=X, W=W, imp=imp, bg_pool=np.stack(pool))
meta.to_csv(os.path.join(a.out, "gunshot_windows.csv"), index=False)
print(meta.groupby(["split", "kind"]).size().unstack(fill_value=0)); print(X.shape)
