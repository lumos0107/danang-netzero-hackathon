"""Tree cover per commune in (merged) Da Nang and overlap with small-hydropower candidates.

Inputs (see data/README.md for sources):
  --communes   DaNang_communes.geojson (HDX COD-AB, 93 commune-level units)
  --projects   01_projects.csv, --links 02_project_communes.csv (Da Nang plan 417/KH-UBND, annex II)
  --worldcover folder with the four ESA WorldCover 2021 v200 tiles
Outputs: results/commune_tree_cover.csv, results/candidate_communes.csv, figures/map_tree_cover_candidates.png
"""
import argparse, glob, json, os
import numpy as np, pandas as pd, rasterio
from rasterio.mask import mask
from shapely.geometry import shape, mapping, box
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import PatchCollection
from matplotlib.patches import Polygon as MplPoly

ap = argparse.ArgumentParser()
ap.add_argument("--communes", required=True); ap.add_argument("--projects", required=True)
ap.add_argument("--links", required=True); ap.add_argument("--worldcover", required=True)
ap.add_argument("--out", default=".")
a = ap.parse_args()

feats = json.load(open(a.communes, encoding="utf-8"))["features"]
tiles = [rasterio.open(p) for p in sorted(glob.glob(os.path.join(a.worldcover, "*.tif")))]
rows = []
for f in feats:
    g = shape(f["geometry"]); p = f["properties"]
    tree = valid = 0
    for t in tiles:
        if not g.intersects(box(*t.bounds)):
            continue
        arr, _ = mask(t, [mapping(g)], crop=True, nodata=0)
        arr = arr[0]
        valid += int((arr > 0).sum()); tree += int((arr == 10).sum())
    c = g.centroid
    # area from pixel count: one pixel is 1/12000 degree; convert with latitude of the centroid
    px_km2 = (111.32 / 12000) * (111.32 * np.cos(np.radians(c.y)) / 12000)
    rows.append(dict(adm2_pcode=p["adm2_pcode"], adm2_name=p["adm2_name"], area_km2=round(valid * px_km2, 1),
                     tree_cover_km2=round(tree * px_km2, 1), tree_cover_pct=round(100 * tree / max(valid, 1), 1),
                     lon=round(c.x, 4), lat=round(c.y, 4)))
df = pd.DataFrame(rows)

proj = pd.read_csv(a.projects, encoding="utf-8-sig"); links = pd.read_csv(a.links, encoding="utf-8-sig")
links = links.merge(proj[["project_id", "planned_MW"]], on="project_id")
per = links.groupby("HDX_adm2_pcode").agg(n_projects=("project_id", "nunique"),
        projects=("project_name", lambda s: "; ".join(s)),
        MW_touching=("planned_MW", "sum")).reset_index().rename(columns={"HDX_adm2_pcode": "adm2_pcode"})
df = df.merge(per, on="adm2_pcode", how="left")
df["candidate"] = df["n_projects"].notna()
df["n_projects"] = df["n_projects"].fillna(0).astype(int)
df["rank_tree_cover"] = df["tree_cover_pct"].rank(ascending=False, method="min").astype(int)
os.makedirs(os.path.join(a.out, "results"), exist_ok=True); os.makedirs(os.path.join(a.out, "figures"), exist_ok=True)
df.sort_values("tree_cover_pct", ascending=False).to_csv(os.path.join(a.out, "results/commune_tree_cover.csv"), index=False)
cand = df[df.candidate].sort_values("MW_touching", ascending=False)
cand.to_csv(os.path.join(a.out, "results/candidate_communes.csv"), index=False)

tot_v = df.area_km2.sum(); tot_t = df.tree_cover_km2.sum()
print(f"city: {tot_v:.0f} km2, tree cover {tot_t:.0f} km2 ({100*tot_t/tot_v:.1f}%)")
print(f"candidate communes: n={len(cand)}, area-weighted tree cover "
      f"{100*cand.tree_cover_km2.sum()/cand.area_km2.sum():.1f}% ; others "
      f"{100*df[~df.candidate].tree_cover_km2.sum()/df[~df.candidate].area_km2.sum():.1f}%")
print(f"median tree cover: candidates {cand.tree_cover_pct.median()} vs others {df[~df.candidate].tree_cover_pct.median()}")
print(cand[["adm2_name", "area_km2", "tree_cover_pct", "rank_tree_cover", "n_projects", "MW_touching", "projects"]].to_string(index=False))

# figure
fig, ax = plt.subplots(figsize=(10, 8.5), dpi=200)
cmap = plt.get_cmap("YlGn")
pc = {r.adm2_pcode: r for r in df.itertuples()}
def polys(g):
    return [g] if g.geom_type == "Polygon" else list(g.geoms)
for f in feats:
    g = shape(f["geometry"]); r = pc[f["properties"]["adm2_pcode"]]
    for pl in polys(g):
        ax.add_patch(MplPoly(np.array(pl.exterior.coords), closed=True, facecolor=cmap(r.tree_cover_pct / 100),
                             edgecolor="#555" if not r.candidate else "#c0392b", linewidth=0.3 if not r.candidate else 1.8,
                             zorder=2 if r.candidate else 1))
OFF = {"Trà Tập": (-0.13, -0.05), "Nam Trà My": (0.14, -0.03), "Phước Trà": (0.16, 0.03), "Phước Hiệp": (-0.17, 0.0),
       "Avương": (-0.05, 0.07), "Đông Giang": (0.14, 0.02), "Trà Đốc": (0.15, 0.0), "Phước Thành": (-0.15, -0.03),
       "Trà Leng": (0.14, 0.0), "Hiệp Đức": (0.1, 0.07), "Nam Giang": (-0.12, 0.05)}
for r in cand.itertuples():
    dx, dy = OFF.get(r.adm2_name, (0, 0))
    ax.annotate(f"{r.adm2_name}: {r.n_projects} proj., {r.tree_cover_pct:.0f}% tree cover", (r.lon, r.lat), xytext=(r.lon + dx, r.lat + dy),
                ha="center", va="center", fontsize=6.5, color="#111", zorder=5, arrowprops=dict(arrowstyle="-", color="#c0392b", lw=0.7),
                bbox=dict(boxstyle="round,pad=0.2", fc="white", ec="#c0392b", lw=0.6, alpha=0.92))
ax.autoscale_view(); ax.set_aspect(1 / np.cos(np.radians(15.6)))
sm = plt.cm.ScalarMappable(cmap=cmap, norm=plt.Normalize(0, 100)); cb = fig.colorbar(sm, ax=ax, shrink=0.6, pad=0.02)
cb.set_label("Tree cover, % of commune area (ESA WorldCover 2021)")
ax.set_title("Small-hydropower candidates sit in Da Nang's heavily forested mountain communes\n"
             "Red outline: 11 communes named for the 13 candidate projects (211 MW) in plan 417/KH-UBND", fontsize=11)
ax.set_xlabel("Longitude"); ax.set_ylabel("Latitude")
ax.text(0.01, 0.01, "Commune boundaries are not project footprints: the plan gives no dam coordinates.\n"
        "Sources: Da Nang plan 417/KH-UBND (2026-08-18); HDX COD-AB boundaries (CC BY 3.0 IGO); "
        "© ESA WorldCover project 2021 (CC BY 4.0)", transform=ax.transAxes, fontsize=6.5, color="#333", va="bottom")
fig.tight_layout(); fig.savefig(os.path.join(a.out, "figures/map_tree_cover_candidates.png"))
