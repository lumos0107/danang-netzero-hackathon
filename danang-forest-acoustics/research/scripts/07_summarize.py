"""Collect the JSON results into tables (CSV + Markdown) and figures."""
import argparse, glob, json, os, numpy as np, pandas as pd
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt

ap = argparse.ArgumentParser(); ap.add_argument("--res", required=True); ap.add_argument("--out", default="..")
a = ap.parse_args()
NAMES = {"energy": "Energy threshold", "basic_cnn": "Basic CNN (from scratch)", "resnet18_scratch": "ResNet18 (from scratch)",
         "resnet18_imagenet": "ResNet18 (ImageNet transfer)"}
ORDER = list(NAMES)
G = {}
for p in glob.glob(os.path.join(a.res, "gunshot_*.json")):
    d = json.load(open(p))
    for sec in ("protocol_A", "protocol_B", "ablation_no_pre_shot", "robustness"):
        for k, v in d.get(sec, {}).items():
            G.setdefault(sec, {})[k] = v
ms = lambda runs, key: (float(np.mean([r[key] for r in runs])), float(np.std([r[key] for r in runs])))
fmt = lambda t: f"{t[0]:.3f}" + (f" ± {t[1]:.3f}" if t[1] > 0 else "")
rows = []
for k in ORDER:
    if k not in G.get("protocol_A", {}): continue
    runs = G["protocol_A"][k]["runs"]; b = G.get("protocol_B", {}).get(k)
    rows.append({"Method": NAMES[k], "Runs": len(runs), "Accuracy": fmt(ms(runs, "accuracy")), "Precision": fmt(ms(runs, "precision")),
                 "Recall": fmt(ms(runs, "recall")), "F1": fmt(ms(runs, "f1")),
                 "False alarms, same-recording background": f"{100*ms(runs,'false_alarm_pre_shot')[0]:.0f}%",
                 "5-fold CV F1": f"{b['f1']:.3f}" if b else "n/a", "5-fold CV precision": f"{b['precision']:.3f}" if b else "n/a",
                 "5-fold CV recall": f"{b['recall']:.3f}" if b else "n/a"})
T1 = pd.DataFrame(rows); os.makedirs(os.path.join(a.out, "results"), exist_ok=True)
T1.to_csv(os.path.join(a.out, "results/exp1_gunshot_detection.csv"), index=False)
rows = []
for k in ORDER:
    if k not in G.get("robustness", {}): continue
    base = ms(G["protocol_A"][k]["runs"], "f1")
    rows.append({"Method": NAMES[k], "Clean": fmt(base), **{f"Noise x{lv}": fmt(ms(G["robustness"][k][lv], "f1")) for lv in ("1", "2", "4")}})
T4 = pd.DataFrame(rows); T4.to_csv(os.path.join(a.out, "results/exp4_noise_robustness.csv"), index=False)
rows = []
for k in ORDER:
    if k not in G.get("ablation_no_pre_shot", {}): continue
    w = G["protocol_A"][k]["runs"]; wo = G["ablation_no_pre_shot"][k]["runs"]
    rows.append({"Method": NAMES[k], "F1 with control": fmt(ms(w, "f1")), "F1 without control": fmt(ms(wo, "f1")),
                 "False alarms on same-recording background, with control": f"{100*ms(w,'false_alarm_pre_shot')[0]:.0f}%",
                 "without control": f"{100*ms(wo,'false_alarm_pre_shot')[0]:.0f}%"})
TA = pd.DataFrame(rows); TA.to_csv(os.path.join(a.out, "results/exp1_ablation_background_control.csv"), index=False)
md = ["### Experiment 1: gunshot detection, authors' test split (19 gunshots, 129 noise, 19 same-recording background)\n", T1.to_markdown(index=False),
      "\n### Background-control ablation\n", TA.to_markdown(index=False), "\n### Experiment 4: F1 under added forest noise\n", T4.to_markdown(index=False)]

gib = {}
for p in glob.glob(os.path.join(a.res, "gibbon_*.json")): gib.update(json.load(open(p)))
if gib:
    T3 = pd.DataFrame([{"Method": NAMES[k], "Accuracy": fmt(ms(v["runs"], "accuracy")), "Precision": fmt(ms(v["runs"], "precision")),
                        "Recall": fmt(ms(v["runs"], "recall")), "F1": fmt(ms(v["runs"], "f1"))} for k, v in sorted(gib.items(), key=lambda kv: ORDER.index(kv[0]))])
    T3.to_csv(os.path.join(a.out, "results/exp3_gibbon_detection.csv"), index=False)
    md += ["\n### Experiment 3: gibbon calls, Dakrong (5-fold CV by recording, 3 repeats, 52 gibbon / 174 other)\n", T3.to_markdown(index=False)]
for p in glob.glob(os.path.join(a.res, "dongnai_*.json")):
    d = json.load(open(p)); json.dump(d, open(os.path.join(a.out, "results", os.path.basename(p).replace("dongnai_", "exp2_dongnai_")), "w"), indent=1)
    md += [f"\n### Experiment 2: species richness from sound, Dong Nai ({d['model']})\n", "```json", json.dumps(d, indent=1), "```"]
    pr = pd.read_csv(p.replace(".json", "_per_recording.csv")); pr.to_csv(os.path.join(a.out, "results/exp2_dongnai_per_recording.csv"), index=False)
    pd.read_csv(p.replace(".json", "_per_species.csv")).to_csv(os.path.join(a.out, "results/exp2_dongnai_per_species.csv"), index=False)
    fig, ax = plt.subplots(1, 2, figsize=(9.5, 4.2), dpi=160)
    jit = np.random.default_rng(0).uniform(-0.15, 0.15, len(pr))
    ax[0].scatter(pr.richness_true + jit, pr.richness_pred, s=22, color="#1b7837", alpha=0.8)
    c = np.polyfit(pr.richness_true, pr.richness_pred, 1); xs = np.array([pr.richness_true.min(), pr.richness_true.max()]); ax[0].plot(xs, c[0] * xs + c[1], color="#333", lw=1)
    ax[0].set_xlabel("Species annotated by experts (per 1-min recording)"); ax[0].set_ylabel("Species detected by the model")
    ax[0].set_title(f"CNN detections: r = {d['model_vs_true']['pearson_r']:.2f}, R² = {d['model_vs_true']['r2']:.2f}", fontsize=10)
    ax[1].scatter(pr.richness_true + jit, pr.acoustic_activity, s=22, color="#888", alpha=0.8)
    ax[1].set_xlabel("Species annotated by experts (per 1-min recording)"); ax[1].set_ylabel("Acoustic activity index (no learning)")
    ax[1].set_title(f"Loudness-type index: r = {d['activity_vs_true']['pearson_r']:.2f}, R² = {d['activity_vs_true']['r2']:.2f}", fontsize=10)
    fig.suptitle("Dong Nai, Vietnam: does sound track bird species richness? (60 recordings, held-out predictions)", fontsize=10.5)
    fig.tight_layout(); fig.savefig(os.path.join(a.out, "figures/exp2_richness.png"))

# figure: Jeju vs forest, same ladder of methods
jeju = {"Energy threshold": 0.486, "Basic CNN (from scratch)": 0.667, "ResNet18 (ImageNet transfer)": 0.849}
have = [k for k in ("energy", "basic_cnn", "resnet18_imagenet") if k in G.get("protocol_A", {})]
if have:
    fig, ax = plt.subplots(figsize=(7.2, 4), dpi=160); x = np.arange(len(have)); w = 0.36
    fj = [jeju[NAMES[k]] for k in have]; ff = [ms(G["protocol_A"][k]["runs"], "f1") for k in have]
    ax.bar(x - w / 2, fj, w, label="Sea: dolphin whistles (Jeju project)", color="#4575b4")
    ax.bar(x + w / 2, [f[0] for f in ff], w, yerr=[f[1] for f in ff], capsize=3, label="Forest: gunshots (Chu Mom Ray, Vietnam)", color="#1b7837")
    for xi, v in zip(x - w / 2, fj): ax.text(xi, v + 0.02, f"{v:.2f}", ha="center", fontsize=9)
    for xi, v in zip(x + w / 2, ff): ax.text(xi, v[0] + v[1] + 0.02, f"{v[0]:.2f}", ha="center", fontsize=9)
    ax.set_xticks(x); ax.set_xticklabels([NAMES[k].replace(" (", "\n(") for k in have], fontsize=9); ax.set_ylim(0, 1.1); ax.set_ylabel("F1 score")
    ax.set_title("The same pipeline works in the sea and in the forest", fontsize=11); ax.legend(fontsize=8, loc="upper left"); ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout(); fig.savefig(os.path.join(a.out, "figures/exp1_sea_vs_forest.png"))
if G.get("robustness"):
    fig, ax = plt.subplots(figsize=(6.4, 3.8), dpi=160); col = {"energy": "#999", "basic_cnn": "#d95f02", "resnet18_scratch": "#7570b3", "resnet18_imagenet": "#1b7837"}
    for k in ORDER:
        if k not in G["robustness"]: continue
        ys = [ms(G["protocol_A"][k]["runs"], "f1")[0]] + [ms(G["robustness"][k][lv], "f1")[0] for lv in ("1", "2", "4")]
        ax.plot(range(4), ys, marker="o", color=col[k], label=NAMES[k])
    ax.set_xticks(range(4)); ax.set_xticklabels(["clean", "noise x1", "noise x2", "noise x4"]); ax.set_ylim(0, 1.05); ax.set_ylabel("F1 score")
    ax.set_title("Detection under added forest background noise", fontsize=11); ax.legend(fontsize=8); ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout(); fig.savefig(os.path.join(a.out, "figures/exp4_noise_robustness.png"))
open(os.path.join(a.out, "results/summary_tables.md"), "w").write("\n".join(md) + "\n")
print("\n".join(md))
