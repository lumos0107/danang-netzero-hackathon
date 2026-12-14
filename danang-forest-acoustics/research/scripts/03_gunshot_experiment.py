"""Experiment 1 (threat-sound detection) and Experiment 4 (noise robustness) on the gunshot windows.

Protocol A  authors' published train/valid/test split, 5 seeds per neural model.
Protocol B  5-fold cross-validation over all windows; the two windows cut from one gunshot clip, and all
            clips of one recording, always stay in the same fold. Pooled out-of-fold predictions.
Ablation    the same model trained WITHOUT the same-recording 'pre_shot' negatives, to show what happens
            when background identity is not controlled.
Robustness  forest background from the training split is added to every test waveform at 1x, 2x and 4x the
            RMS of the test window; the decision threshold stays fixed.
"""
import argparse, json, os, time, numpy as np, pandas as pd, torch
from sklearn.model_selection import StratifiedGroupKFold
from audio_common import spec_image, impulsiveness_db, train_predict, best_threshold, prf

ap = argparse.ArgumentParser()
ap.add_argument("--feat", required=True); ap.add_argument("--out", required=True)
ap.add_argument("--models", default="energy,basic_cnn"); ap.add_argument("--weights", default=None)
ap.add_argument("--seeds", type=int, default=5); ap.add_argument("--epochs", type=int, default=20)
ap.add_argument("--skip_cv", action="store_true")
a = ap.parse_args()
torch.set_num_threads(4)
z = np.load(os.path.join(a.feat, "gunshot_windows.npz")); m = pd.read_csv(os.path.join(a.feat, "gunshot_windows.csv"))
X, W, imp, pool = z["X"], z["W"], z["imp"], z["bg_pool"]; y = m.y.values
tr, va, te = [(m.split == s).values for s in ("train", "valid", "test")]
log = lambda s: print(s, flush=True)

def noisy(idx, k, seed=0):
    rng = np.random.default_rng(seed); out_w = []
    for i in idx:
        w = W[i]; b = pool[rng.integers(len(pool))]
        out_w.append(w + b * (k * np.sqrt(np.mean(w ** 2)) / (np.sqrt(np.mean(b ** 2)) + 1e-9)))
    return np.stack(out_w)

te_idx = np.where(te)[0]; LEVELS = [1, 2, 4]
noisy_W = {k: noisy(te_idx, k) for k in LEVELS}
noisy_X = {k: np.stack([spec_image(w) for w in noisy_W[k]]).astype(np.float32) for k in LEVELS}
noisy_imp = {k: np.array([impulsiveness_db(w) for w in noisy_W[k]]) for k in LEVELS}
kinds_te = m.kind.values[te]

def detail(yt, pred):
    r = prf(yt, pred)
    r["false_alarm_pre_shot"] = float(pred[kinds_te == "pre_shot"].mean()); r["false_alarm_noise"] = float(pred[kinds_te == "noise"].mean())
    return r

res = {"protocol_A": {}, "protocol_B": {}, "ablation_no_pre_shot": {}, "robustness": {}, "n": {
    s: m[m.split == s].kind.value_counts().to_dict() for s in ("train", "valid", "test")}}
for name in a.models.split(","):
    t0 = time.time(); log(f"== {name}")
    if name == "energy":
        th, _ = best_threshold(y[tr | va], imp[tr | va])
        res["protocol_A"][name] = {"runs": [detail(y[te], imp[te] >= th)], "threshold_db": th}
        res["robustness"][name] = {str(k): [prf(y[te], noisy_imp[k] >= th)] for k in LEVELS}
    else:
        runs, rob = [], {str(k): [] for k in LEVELS}
        for s in range(a.seeds):
            th, ps = train_predict(name, X[tr], y[tr], X[va], y[va], [X[te]] + [noisy_X[k] for k in LEVELS], s, a.weights, a.epochs)
            runs.append(detail(y[te], ps[0] >= th))
            for k, p in zip(LEVELS, ps[1:]):
                rob[str(k)].append(prf(y[te], p >= th))
            log(f"  seed{s} f1={runs[-1]['f1']:.3f} p={runs[-1]['precision']:.3f} r={runs[-1]['recall']:.3f} "
                f"fa_pre={runs[-1]['false_alarm_pre_shot']:.2f} | noisy f1 " + " ".join(f"{rob[str(k)][-1]['f1']:.3f}" for k in LEVELS) + f"  [{time.time()-t0:.0f}s]")
        res["protocol_A"][name] = {"runs": runs}; res["robustness"][name] = rob
        # ablation: drop the same-recording negatives from training and validation
        keep_tr = tr & (m.kind.values != "pre_shot"); keep_va = va & (m.kind.values != "pre_shot")
        ab = []
        for s in range(min(a.seeds, 3)):
            th, ps = train_predict(name, X[keep_tr], y[keep_tr], X[keep_va], y[keep_va], [X[te]], s, a.weights, a.epochs)
            ab.append(detail(y[te], ps[0] >= th))
        res["ablation_no_pre_shot"][name] = {"runs": ab}
        log(f"  ablation fa_pre={np.mean([r['false_alarm_pre_shot'] for r in ab]):.2f} f1={np.mean([r['f1'] for r in ab]):.3f}")
    if not a.skip_cv:
        # every gunshot clip keeps its recording key as group; noise clips are grouped in blocks of ten files
        grp = np.where(m.kind.values == "noise", "n" + (m.groupby("kind").cumcount() // 10).astype(str), m.group.values)
        oof = np.zeros(len(y), bool)
        for f, (i_tr, i_te) in enumerate(StratifiedGroupKFold(5, shuffle=True, random_state=0).split(X, y, grp)):
            if name == "energy":
                th, _ = best_threshold(y[i_tr], imp[i_tr]); oof[i_te] = imp[i_te] >= th
            else:
                i_tr2, i_va2 = next(StratifiedGroupKFold(5, shuffle=True, random_state=1).split(X[i_tr], y[i_tr], grp[i_tr]))
                th, ps = train_predict(name, X[i_tr][i_tr2], y[i_tr][i_tr2], X[i_tr][i_va2], y[i_tr][i_va2], [X[i_te]], 0, a.weights, a.epochs)
                oof[i_te] = ps[0] >= th
        r = prf(y, oof); r["false_alarm_pre_shot"] = float(oof[m.kind.values == "pre_shot"].mean()); r["false_alarm_noise"] = float(oof[m.kind.values == "noise"].mean())
        res["protocol_B"][name] = r; log(f"  CV f1={r['f1']:.3f} p={r['precision']:.3f} r={r['recall']:.3f} acc={r['accuracy']:.3f}  [{time.time()-t0:.0f}s]")
    os.makedirs(a.out, exist_ok=True)
    json.dump(res, open(os.path.join(a.out, f"gunshot_{name}.json"), "w"), indent=1)
