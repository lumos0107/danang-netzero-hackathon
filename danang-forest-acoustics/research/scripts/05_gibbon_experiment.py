"""Experiment 3: northern yellow-cheeked gibbon (Nomascus annamensis) calls, Dakrong Nature Reserve, Vietnam.

226 twelve-second clips (52 with gibbon song) from 11 source recordings. 5-fold cross-validation in which all
clips of one source recording stay in the same fold; pooled out-of-fold predictions; repeated for 3 seeds.
The dataset is small and was published as a test set, so this is a supporting experiment.
"""
import argparse, json, os, numpy as np, torch
from sklearn.model_selection import StratifiedGroupKFold
from audio_common import train_predict, prf

ap = argparse.ArgumentParser(); ap.add_argument("--feat", required=True); ap.add_argument("--out", required=True)
ap.add_argument("--models", default="basic_cnn"); ap.add_argument("--weights", default=None); ap.add_argument("--epochs", type=int, default=20)
a = ap.parse_args(); torch.set_num_threads(4)
z = np.load(os.path.join(a.feat, "gibbon_clips.npz"), allow_pickle=True); X, y, g = z["X"], z["y"], z["group"]
res = {}
for name in a.models.split(","):
    runs = []
    for seed in range(3):
        oof = np.zeros(len(y), bool)
        for i_tr, i_te in StratifiedGroupKFold(5, shuffle=True, random_state=seed).split(X, y, g):
            i_tr2, i_va2 = next(StratifiedGroupKFold(4, shuffle=True, random_state=seed + 10).split(X[i_tr], y[i_tr], g[i_tr]))
            th, ps = train_predict(name, X[i_tr][i_tr2], y[i_tr][i_tr2], X[i_tr][i_va2], y[i_tr][i_va2], [X[i_te]], seed, a.weights, a.epochs, bs=16)
            oof[i_te] = ps[0] >= th
        runs.append(prf(y, oof)); print(name, seed, {k: round(v, 3) for k, v in runs[-1].items()}, flush=True)
    res[name] = {"runs": runs}
    json.dump(res, open(os.path.join(a.out, f"gibbon_{name}.json"), "w"), indent=1)
