"""Train the final detectors once and export them for the app team.

gunshot  ResNet18 (ImageNet), authors' train/valid split, seed 0: the same run as Experiment 1 (test F1 0.947).
gibbon   ResNet18 (ImageNet), trained on 4 of 5 recording-grouped folds, threshold and score from the held-out
         fold. The cross-validated score for this setup is F1 0.906 (Experiment 3).

Each model is saved as TorchScript (.pt) and ONNX (.onnx). Input: float32 [N, 1, 128, 128] spectrogram image
scaled to 0..1. Output: [N] logits; probability = sigmoid(logit). model_card.json records thresholds and scores.
"""
import argparse, json, os, numpy as np, pandas as pd, torch
from sklearn.model_selection import StratifiedGroupKFold
from audio_common import train_predict, prf

ap = argparse.ArgumentParser(); ap.add_argument("--feat", required=True); ap.add_argument("--weights", required=True)
ap.add_argument("--out", required=True); ap.add_argument("--epochs", type=int, default=20)
a = ap.parse_args(); torch.set_num_threads(4); os.makedirs(a.out, exist_ok=True)
card = {}

def export(model, name):
    model.eval(); ex = torch.rand(1, 1, 128, 128)
    torch.jit.trace(model, ex).save(os.path.join(a.out, name + ".pt"))
    torch.onnx.export(model, ex, os.path.join(a.out, name + ".onnx"), input_names=["spectrogram"], output_names=["logit"],
                      dynamic_axes={"spectrogram": {0: "n"}, "logit": {0: "n"}}, opset_version=17, dynamo=False)

z = np.load(os.path.join(a.feat, "gunshot_windows.npz")); m = pd.read_csv(os.path.join(a.feat, "gunshot_windows.csv"))
X, y = z["X"], m.y.values; tr, va, te = [(m.split == s).values for s in ("train", "valid", "test")]
th, ps, model = train_predict("resnet18_imagenet", X[tr], y[tr], X[va], y[va], [X[te]], 0, a.weights, a.epochs, return_model=True)
r = prf(y[te], ps[0] >= th); export(model, "gunshot_resnet18")
card["gunshot_resnet18"] = dict(label="gunshot", sample_rate=16000, window_s=1.0, freq_range_hz=[0, 8000], threshold=th,
                                test=dict(n_pos=int(y[te].sum()), n_neg=int((y[te] == 0).sum()), **r), cv_f1=0.920,
                                data="Chu Mom Ray National Park gunshots (Vu et al. 2024)")
print("gunshot", th, r, flush=True)

z = np.load(os.path.join(a.feat, "gibbon_clips.npz"), allow_pickle=True); X, y, g = z["X"], z["y"], z["group"]
i_tr, i_va = next(StratifiedGroupKFold(5, shuffle=True, random_state=0).split(X, y, g))
th, ps, model = train_predict("resnet18_imagenet", X[i_tr], y[i_tr], X[i_va], y[i_va], [X[i_va]], 0, a.weights, a.epochs, bs=16, return_model=True)
r = prf(y[i_va], ps[0] >= th); export(model, "gibbon_resnet18")
card["gibbon_resnet18"] = dict(label="gibbon", sample_rate=8000, window_s=12.0, freq_range_hz=[0, 4000], threshold=th,
                               heldout_fold=dict(n_pos=int(y[i_va].sum()), n_neg=int((y[i_va] == 0).sum()), **r,
                                                 note="threshold was chosen on this fold, so this score is optimistic"),
                               cv_f1=0.906, data="Dakrong Nature Reserve gibbon clips (Clink et al. 2024)")
print("gibbon", th, r, flush=True)
json.dump(card, open(os.path.join(a.out, "model_card.json"), "w"), indent=1)
