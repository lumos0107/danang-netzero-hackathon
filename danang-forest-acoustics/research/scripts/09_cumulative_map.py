"""Cumulative small-hydropower pressure per commune: operating + under construction + candidates.

Operating and under-construction small plants come from the VKU team's local research (Da Nang Decision
773/QD-UBND 2026, appendix XIV), stored in data/hydropower_existing_small.csv. Candidates come from plan
417/KH-UBND. A project that spans two communes is counted in both. Run 01_map_analysis.py first.
Outputs: results/commune_cumulative_hydro.csv, figures/map_cumulative_hydro.png
"""
import argparse, json, os, re, unicodedata
import numpy as np, pandas as pd
from shapely.geometry import shape
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon as MplPoly
from matplotlib.lines import Line2D

ap = argparse.ArgumentParser(); ap.add_argument("--communes", required=True); ap.add_argument("--out", default=".")
a = ap.parse_args()

def norm(s):
    s = unicodedata.normalize("NFD", s.replace("Đ", "D").replace("đ", "d"))
    return re.sub(r"[^a-z]", "", "".join(c for c in s if unicodedata.category(c) != "Mn").lower())

c = pd.read_csv(os.path.join(a.out, "results/commune_tree_cover.csv")); key = {norm(n): p for n, p in zip(c.adm2_name, c.adm2_pcode)}
e = pd.read_csv(os.path.join(a.out, "data/hydropower_existing_small.csv"))
rows = [dict(adm2_pcode=key[norm(n.strip())], status=r.status, MW=r.capacity_MW) for r in e.itertuples() for n in r.communes.split(";")]
ex = pd.DataFrame(rows)
for s in ("operating", "under_construction"):
    g = ex[ex.status == s].groupby("adm2_pcode").MW.agg(["count", "sum"]); g.columns = [f"n_{s}", f"MW_{s}"]
    c = c.merge(g.reset_index(), on="adm2_pcode", how="left")
c = c.rename(columns={"n_projects": "n_candidate", "MW_touching": "MW_candidate"}).drop(columns=["projects", "candidate", "rank_tree_cover"])
num = [k for k in c.columns if k.startswith(("n_", "MW_"))]; c[num] = c[num].fillna(0)
c["n_total"] = c.n_operating + c.n_under_construction + c.n_candidate
c["MW_total"] = c.MW_operating + c.MW_under_construction + c.MW_candidate
out = c[c.n_total > 0].sort_values("MW_total", ascending=False)
out.to_csv(os.path.join(a.out, "results/commune_cumulative_hydro.csv"), index=False)
print(out[["adm2_name", "tree_cover_pct", "n_operating", "MW_operating", "n_under_construction", "MW_under_construction",
           "n_candidate", "MW_candidate", "MW_total"]].to_string(index=False))
both = out[(out.n_candidate > 0) & (out.n_operating + out.n_under_construction > 0)]
print(f"communes with any small hydro: {len(out)}; candidate communes that already have plants: {len(both)} of {(out.n_candidate > 0).sum()}")

feats = json.load(open(a.communes, encoding="utf-8"))["features"]; pc = {r.adm2_pcode: r for r in c.itertuples()}
fig, ax = plt.subplots(figsize=(10, 8.5), dpi=200); cmap = plt.get_cmap("YlGn")
for f in feats:
    g = shape(f["geometry"]); r = pc[f["properties"]["adm2_pcode"]]
    for pl in ([g] if g.geom_type == "Polygon" else list(g.geoms)):
        ax.add_patch(MplPoly(np.array(pl.exterior.coords), closed=True, facecolor=cmap(r.tree_cover_pct / 100), edgecolor="#666", linewidth=0.3))
# protected areas at commune level: the reserve lies inside these communes; it does not fill them
pa = pd.read_csv(os.path.join(a.out, "data/protected_area_communes.csv")); PA_COL = {"Ngoc Linh Nature Reserve": "#6a1b9a", "Saola Species and Habitat Conservation Area": "#00838f"}
name_pc = dict(zip(c.adm2_name, c.adm2_pcode)); pa["adm2_pcode"] = pa.current_commune.map(name_pc)
for f in feats:
    for r in pa[pa.adm2_pcode == f["properties"]["adm2_pcode"]].itertuples():
        g = shape(f["geometry"])
        for pl in ([g] if g.geom_type == "Polygon" else list(g.geoms)):
            ax.add_patch(MplPoly(np.array(pl.exterior.coords), closed=True, facecolor="none", edgecolor=PA_COL[r.protected_area], linewidth=1.6, hatch="///", alpha=0.75, zorder=3))
# Song Thanh: no commune list in the sources we could open, so only the published coordinate range is drawn
from matplotlib.patches import Rectangle
ax.add_patch(Rectangle((107 + 21 / 60, 15 + 13 / 60), 29 / 60, 28 / 60, fill=False, edgecolor="#ad1457", linewidth=1.4, linestyle="--", zorder=3))
ax.text(107 + 21 / 60 + 0.01, 15 + 41 / 60 + 0.012, "Song Thanh (published coordinate range)", fontsize=6.5, color="#ad1457", zorder=6)
for a_, g_ in pa.groupby("protected_area"):
    sub = out[out.adm2_name.isin(set(g_.current_commune))]
    print(f"{a_}: communes {sorted(set(g_.current_commune))}; operating {int(sub.n_operating.sum())} listings / under construction {int(sub.n_under_construction.sum())} / candidates {int(sub.n_candidate.sum())} (projects spanning two communes are listed twice)")
COL = {"operating": "#1f4e9c", "under_construction": "#e08a00", "candidate": "#c0392b"}
for r in out.itertuples():
    k = 0
    for s in ("operating", "under_construction", "candidate"):
        mw = getattr(r, f"MW_{s}"); n = int(getattr(r, f"n_{s}"))
        if n:
            ax.scatter(r.lon + (k - 1) * 0.035, r.lat, s=16 + mw * 2.2, color=COL[s], edgecolor="white", linewidth=0.6, alpha=0.9, zorder=4)
            ax.text(r.lon + (k - 1) * 0.035, r.lat, str(n), ha="center", va="center", fontsize=5.5, color="white", fontweight="bold", zorder=5)
        k += 1
OFF = {"Trà Tập": (-0.42, 0.03), "Nam Trà My": (0.36, 0.04), "Trà Linh": (-0.4, -0.06)}
for r in out[out.adm2_name.isin(OFF)].itertuples():
    dx, dy = OFF[r.adm2_name]
    ax.annotate(f"{r.adm2_name}: {r.MW_operating:.0f} MW operating,\n{r.MW_under_construction:.0f} MW building, {r.MW_candidate:.0f} MW candidate", (r.lon, r.lat),
                xytext=(r.lon + dx, r.lat + dy), ha="center", va="center", fontsize=6.5, zorder=6, arrowprops=dict(arrowstyle="-", color="#333", lw=0.6),
                bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#333", lw=0.6, alpha=0.93))
ax.autoscale_view(); ax.set_aspect(1 / np.cos(np.radians(15.6)))
cb = fig.colorbar(plt.cm.ScalarMappable(cmap=cmap, norm=plt.Normalize(0, 100)), ax=ax, shrink=0.6, pad=0.02)
cb.set_label("Tree cover, % of commune area (ESA WorldCover 2021)")
ax.legend(handles=[Line2D([], [], marker="o", ls="", color=COL[s], markersize=8, label=l) for s, l in
                   [("operating", "Operating (22 plants)"), ("under_construction", "Under construction (7)"), ("candidate", "Candidate under review (13)")]] +
                  [Line2D([], [], marker="s", ls="", markerfacecolor="none", markeredgecolor=v, markersize=8, label="Communes containing " + k.split(" Nature")[0].split(" Species")[0] + " reserve") for k, v in PA_COL.items()],
          title="Small hydropower, by commune\n(circle size = MW, number = projects)", loc="upper left", fontsize=7, title_fontsize=7, frameon=True)
ax.set_title("New small-hydropower candidates are planned where plants already operate, in communes that hold nature reserves", fontsize=10)
ax.set_xlabel("Longitude"); ax.set_ylabel("Latitude")
fig.text(0.5, 0.012, "Circles sit at commune centres, not at dam sites. A project spanning two communes is counted in both.\n"
        "Sources: operating and under construction from Da Nang Decision 773/QD-UBND (2026), compiled by the VKU team;\n"
        "candidates from plan 417/KH-UBND; reserve communes from nbca.gov.vn; Song Thanh range from the BirdLife sourcebook;\n"
        "HDX COD-AB boundaries; © ESA WorldCover project 2021. Hatching marks whole communes, not reserve boundaries.", fontsize=6.5, color="#333", va="bottom", ha="center")
fig.tight_layout(rect=(0, 0.07, 1, 1)); fig.savefig(os.path.join(a.out, "figures/map_cumulative_hydro.png"))
