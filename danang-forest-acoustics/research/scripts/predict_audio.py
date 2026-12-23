"""Run an exported detector on one audio file and write the detections as JSON.

    python predict_audio.py --model ../models/gunshot_resnet18.pt --audio forest.wav --out detections.json

The model name decides the preprocessing (see ../models/model_card.json):
  gunshot_resnet18  16 kHz, 1-second windows, hop 0.5 s
  gibbon_resnet18    8 kHz, 12-second windows, hop 6 s
Output: a list of {"start", "end", "label", "confidence", "detected"}; times are seconds from the start of the file.
"""
import argparse, json, os, numpy as np, soundfile as sf, torch
from audio_common import to_sr, cut, spec_image, gibbon_image, SR

ap = argparse.ArgumentParser(); ap.add_argument("--model", required=True); ap.add_argument("--audio", required=True)
ap.add_argument("--out", default=None); ap.add_argument("--all", action="store_true", help="keep windows below the threshold too")
a = ap.parse_args()
name = os.path.splitext(os.path.basename(a.model))[0]
card = json.load(open(os.path.join(os.path.dirname(a.model), "model_card.json")))[name]
x, sr = sf.read(a.audio); dur = len(x) / sr
win, hop = card["window_s"], card["window_s"] / 2
starts = np.arange(0, max(dur - win, 0) + 1e-9, hop)
if card["label"] == "gibbon":
    imgs = [gibbon_image(x[int(s * sr): int((s + win) * sr)], sr) for s in starts]
else:
    x16 = to_sr(x, sr); imgs = [spec_image(cut(x16, s)) for s in starts]
with torch.no_grad():
    p = torch.sigmoid(torch.jit.load(a.model)(torch.from_numpy(np.stack(imgs).astype(np.float32))[:, None])).numpy()
rows = [dict(start=round(float(s), 2), end=round(float(min(s + win, max(dur, win))), 2), label=card["label"],
             confidence=round(float(c), 3), detected=bool(c >= card["threshold"])) for s, c in zip(starts, p)]
if not a.all:
    rows = [r for r in rows if r["detected"]]
out = dict(file=os.path.basename(a.audio), duration_s=round(dur, 2), model=name, threshold=card["threshold"], detections=rows)
txt = json.dumps(out, indent=1)
print(txt) if not a.out else open(a.out, "w").write(txt)
