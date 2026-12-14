"""Experiment 2: can sound stand in for a biodiversity survey? (Dong Nai, WABAD annotations)

Ground truth  species richness of each one-minute recording = number of bird species an expert annotated in it.
Model         ResNet18 with one output per species (species annotated in at least 10 of the 60 recordings),
              trained on 1-second windows. 5-fold cross-validation by recording: the model never hears a
              recording it is scored on. A species counts as detected in a recording when the mean of its
              three highest window probabilities is at least 0.5.
Baseline      'acoustic activity': share of time-frequency cells more than 3 dB above the per-frequency median
              of the recording. No learning.
Reported      correlation between predicted and annotated richness per recording, and detection F1 per species.
"""
import argparse, json, os, numpy as np, pandas as pd, torch, torch.nn as nn, torch.nn.functional as F
from scipy.stats import spearmanr, pearsonr
from sklearn.model_selection import GroupKFold
from audio_common import ResNet18TL, BasicCNN

ap = argparse.ArgumentParser(); ap.add_argument("--feat", required=True); ap.add_argument("--out", required=True)
ap.add_argument("--model", default="resnet18_imagenet"); ap.add_argument("--weights", default=None)
ap.add_argument("--epochs", type=int, default=8); ap.add_argument("--min_recs", type=int, default=10)
a = ap.parse_args(); torch.set_num_threads(4); torch.manual_seed(0); np.random.seed(0)
z = np.load(os.path.join(a.feat, "dongnai_windows.npz"), allow_pickle=True); X, Yall, rec, species = z["X"], z["Y"], z["rec"], z["species"]
recs = np.unique(rec); R = len(recs)
rec_Y = np.stack([Yall[rec == r].max(0) for r in recs])          # recording x species presence
true_rich = rec_Y.sum(1)
keep = rec_Y.sum(0) >= a.min_recs; Y = Yall[:, keep].astype(np.float32); K = int(keep.sum())
print(f"{R} recordings, {len(species)} species, {K} modelled; richness {true_rich.min()}-{true_rich.max()}")

# baseline: acoustic activity per recording
act = []
for r in recs:
    S = np.concatenate(list(X[rec == r]), axis=1)                 # 128 x (60*128), values 0..1 = 80 dB
    act.append(float(((S - np.median(S, axis=1, keepdims=True)) * 80 > 3).mean()))
act = np.array(act)

def build():
    if a.model == "basic_cnn":
        m = BasicCNN(); m.h[-1] = nn.Linear(64, K); m.forward = lambda x, m=m: m.h(m.f(x)); return m
    m = ResNet18TL(a.weights if a.model == "resnet18_imagenet" else None); m.m.fc = nn.Linear(512, K)
    m.forward = lambda x, m=m: m.m((x.repeat(1, 3, 1, 1) - m.mean) / m.std); return m

Xt = torch.from_numpy(X)[:, None]; Yt = torch.from_numpy(Y)
P = np.zeros((len(X), K), np.float32)
for f, (i_tr, i_te) in enumerate(GroupKFold(5).split(X, groups=rec)):
    model = build(); opt = torch.optim.AdamW(model.parameters(), lr=3e-4, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 1e-3, total_steps=a.epochs * (len(i_tr) // 32 + 1))
    pw = torch.clamp((1 - Yt[i_tr].mean(0)) / (Yt[i_tr].mean(0) + 1e-6), max=10.0)
    for ep in range(a.epochs):
        model.train(); perm = torch.from_numpy(np.random.permutation(i_tr))
        for i in range(0, len(perm), 32):
            idx = perm[i:i + 32]
            if len(idx) < 2: continue
            loss = F.binary_cross_entropy_with_logits(model(torch.roll(Xt[idx], np.random.randint(-8, 9), dims=3)), Yt[idx], pos_weight=pw)
            opt.zero_grad(); loss.backward(); opt.step(); sched.step()
    model.eval()
    with torch.no_grad():
        P[i_te] = torch.cat([torch.sigmoid(model(Xt[i_te[i:i + 128]])) for i in range(0, len(i_te), 128)]).numpy()
    print("fold", f, "done", flush=True)

rec_score = np.stack([np.sort(P[rec == r], axis=0)[-3:].mean(0) for r in recs]); det = rec_score >= 0.5
pred_rich = det.sum(1); T = rec_Y[:, keep].astype(bool)
tp = (det & T).sum(0); fp = (det & ~T).sum(0); fn = (~det & T).sum(0)
f1 = 2 * tp / np.maximum(2 * tp + fp + fn, 1)
out = dict(model=a.model, n_recordings=int(R), n_species_total=int(len(species)), n_species_modelled=K,
           richness_true_mean=float(true_rich.mean()), richness_pred_mean=float(pred_rich.mean()),
           model_vs_true=dict(pearson_r=float(pearsonr(pred_rich, true_rich)[0]), r2=float(pearsonr(pred_rich, true_rich)[0] ** 2),
                              spearman=float(spearmanr(pred_rich, true_rich)[0]), p=float(spearmanr(pred_rich, true_rich)[1])),
           activity_vs_true=dict(pearson_r=float(pearsonr(act, true_rich)[0]), r2=float(pearsonr(act, true_rich)[0] ** 2),
                                 spearman=float(spearmanr(act, true_rich)[0]), p=float(spearmanr(act, true_rich)[1])),
           species_detection=dict(macro_f1=float(f1.mean()), micro_precision=float(tp.sum() / max(tp.sum() + fp.sum(), 1)),
                                  micro_recall=float(tp.sum() / max(tp.sum() + fn.sum(), 1))))
print(json.dumps(out, indent=1))
json.dump(out, open(os.path.join(a.out, f"dongnai_{a.model}.json"), "w"), indent=1)
pd.DataFrame(dict(recording=recs, richness_true=true_rich, richness_pred=pred_rich, acoustic_activity=act)).to_csv(os.path.join(a.out, f"dongnai_{a.model}_per_recording.csv"), index=False)
pd.DataFrame(dict(species=species[keep], n_recordings=T.sum(0), f1=f1.round(3))).sort_values("f1", ascending=False).to_csv(os.path.join(a.out, f"dongnai_{a.model}_per_species.csv"), index=False)
