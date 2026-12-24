# Research: can we "listen before building" in Da Nang's forests?

Working results for the project plan in [`../2_Listening_Before_Building_Plan_EN.pdf`](../2_Listening_Before_Building_Plan_EN.pdf).
Branch `research/forest-acoustics`. Status: first full pass, December 2026.

## What we wanted to show

The plan makes two claims that need evidence.

1. **The technology works in a forest.** The pipeline we validated on dolphin whistles in Jeju
   (1-second clips, spectrogram image, ImageNet-pretrained ResNet18) can also pick out threat sounds and
   animal sounds in Vietnamese forest recordings.
2. **We know where it is needed.** The small-hydropower candidates in Da Nang really are in forest that
   matters.

No field recording was done. All audio is published, openly licensed data recorded in Vietnam.

## Results in one table

| Question | Data | Result |
|---|---|---|
| Where are the hydropower candidates? | Da Nang plan 417/KH-UBND, ESA WorldCover 2021 | The 11 communes named for the 13 candidate projects have a median tree cover of 92%. The other 82 communes: 61%. |
| Can the Jeju pipeline detect a forest threat sound? | Gunshots, Chu Mom Ray National Park | F1 0.947 on the authors' test split, 0.920 in 5-fold cross-validation. Energy threshold: 0.43. Basic CNN: 0.63. |
| Does it survive background noise? | Same, with forest noise added | F1 0.90 at 1x noise, 0.86 at 2x, 0.59 at 4x. |
| Can it detect an endangered animal of the Annamites? | Gibbon song, Dakrong Nature Reserve | F1 0.91 (mean of three cross-validation repeats). |
| Can sound stand in for a biodiversity survey? | 61 bird species, Dong Nai | Only weakly so far: correlation with expert species counts r = 0.33 (p = 0.01). Not yet good enough to use as a score. |

![Sea versus forest](figures/exp1_sea_vs_forest.png)

## 1. Map analysis: where the candidates are

**Correction to the plan.** Da Nang's plan 417/KH-UBND (18 Aug 2026) sets **373 MW as the ceiling** for
additional small hydropower in 2026-2030. It names **13 candidate projects totalling 211 MW** that are
"under review". Neither figure is an approved or operating capacity. The plan gives the commune of each
project but no dam coordinates.

We computed the share of each commune covered by trees (ESA WorldCover 2021, 10 m, class 10) for all 93
commune-level units of the merged city.

![Map](figures/map_tree_cover_candidates.png)

- Whole city: 80% tree cover. The 11 candidate communes together: 90%. All other communes: 77%.
- Six of the 13 projects (117 MW) touch **Trà Tập** (92% tree cover) and four of those also touch
  **Nam Trà My** (91%). This is the natural case-study area.
- Full tables: [`results/commune_tree_cover.csv`](results/commune_tree_cover.csv),
  [`results/candidate_communes.csv`](results/candidate_communes.csv).

Limits: "tree cover" includes plantations such as acacia and is not Vietnam's legal forest map. A commune
boundary is not a project footprint, so this shows where to look first, not what a dam would destroy.
Protected-area boundaries are not included yet.

## 2. Experiment 1: detecting a threat sound (gunshots)

**Data.** Vu, Phan, Le & Clink (2024): 729 clips recorded with smartphones in Chu Mom Ray National Park,
87 with a gunshot and 642 without. We used the authors' published train / validation / test split.

**Method.** Same as Jeju, adapted to 16 kHz audio: 1-second window, spectrogram 0-8 kHz, 128x128 image,
ResNet18 pretrained on ImageNet, fine-tuned. Compared with an energy threshold and a small CNN trained
from scratch. Five random seeds per neural model.

**A problem in the data, and how we controlled for it.** Almost all non-gunshot clips come from three
recordings, while the gunshots come from 56. A model can therefore score well by learning *which recording
it is hearing* instead of *whether there is a shot*. The authors cut each gunshot clip with 1.5 s of
padding before the shot, so we took the first second of every gunshot clip as an extra negative:
background from the same recording, moments before the shot.

![Example windows](figures/gunshot_examples.png)

**Results** on the test split (19 gunshots, 129 non-gunshot clips, 19 same-recording backgrounds):

| Method | Accuracy | Precision | Recall | F1 | False alarms on same-recording background | 5-fold CV F1 |
|---|---|---|---|---|---|---|
| Energy threshold | 0.790 | 0.310 | 0.684 | 0.426 | 16% | 0.449 |
| Basic CNN (from scratch) | 0.910 ± 0.020 | 0.612 ± 0.084 | 0.663 ± 0.086 | 0.629 ± 0.053 | 33% | 0.631 |
| ResNet18 (from scratch, 3 seeds) | 0.982 ± 0.005 | 0.981 ± 0.026 | 0.860 ± 0.050 | 0.915 ± 0.025 | 0% | not run |
| **ResNet18 (ImageNet transfer)** | **0.988** | **0.947** | **0.947** | **0.947** | **0%** | **0.920** |

All five ResNet18 seeds gave the same test result: 18 of 19 gunshots found, 1 false alarm.
In cross-validation over all 87 gunshots: precision 0.910, recall 0.931.

**The control matters.** Trained without the same-recording negatives, the same ResNet18 raised a false
alarm on 40% of the pre-shot backgrounds and its F1 fell to 0.80. Reported scores on this kind of dataset
can be too optimistic unless the background is controlled.

| Method | F1 with control | F1 without | False alarms on same-recording background: with | without |
|---|---|---|---|---|
| Basic CNN | 0.629 | 0.606 | 33% | 54% |
| ResNet18 (from scratch) | 0.915 | 0.738 | 0% | 53% |
| ResNet18 (ImageNet transfer) | 0.947 | 0.796 | 0% | 40% |

**Compared with Jeju.** Jeju dolphin whistles: energy 0.486, basic CNN 0.667, ResNet18 0.849. The same
ordering appears in the forest.

**What ImageNet pretraining adds.** On clean gunshot audio most of the gain comes from the ResNet18
architecture: trained from random weights it already reaches F1 0.915. Pretraining adds a little accuracy,
removes the run-to-run variation, and matters most under noise (next section) and on the smaller gibbon
dataset.

**Compared with the source paper.** Vu et al. report F1 above 0.80 for AlexNet and VGG16 and poor results
for ResNet18 on their image set. Our input (1-second windows, linear spectrogram) and test set (with the
added control windows) differ from theirs, so the numbers are not a like-for-like comparison.

## 3. Experiment 4: noise robustness

Forest background taken from training-split clips was added to every test waveform at 1, 2 and 4 times the
RMS level of the test window. The decision threshold was not re-tuned.

| Method | Clean | Noise x1 | Noise x2 | Noise x4 |
|---|---|---|---|---|
| Energy threshold | 0.426 | 0.303 | 0.231 | 0.222 |
| Basic CNN (from scratch) | 0.629 | 0.447 | 0.312 | 0.252 |
| ResNet18 (from scratch) | 0.915 | 0.827 | 0.631 | 0.316 |
| ResNet18 (ImageNet transfer) | 0.947 | 0.903 | 0.858 | 0.590 |

![Noise robustness](figures/exp4_noise_robustness.png)

In Jeju the ResNet18 fell to 0.665 / 0.522 / 0.414 at the same three levels. The noise definitions are
similar but not identical, so read this as "degrades gracefully up to 2x", not as a direct comparison.

## 4. Experiment 3: an endangered animal (gibbons)

**Data.** Clink et al. (2024): 228 twelve-second clips from Dakrong Nature Reserve, Quang Tri, labelled
gibbon (*Nomascus annamensis*) or not. Two clips with identical audio and opposite labels were dropped,
leaving 52 gibbon and 174 other clips from 11 source recordings.

**Why this species.** The largest known population of *N. annamensis* in Vietnam is in Song Thanh Nature
Reserve (an estimated 443 groups in 2019), in the mountains of former Quang Nam, now part of Da Nang.

**Method.** Each clip resampled to 8 kHz, whole 12 s as one 128x128 spectrogram (0-4 kHz). 5-fold
cross-validation with all clips of one source recording kept in the same fold, repeated three times.

| Method | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|
| Basic CNN (from scratch) | 0.695 ± 0.026 | 0.378 ± 0.042 | 0.506 ± 0.071 | 0.432 ± 0.050 |
| **ResNet18 (ImageNet transfer)** | **0.959 ± 0.008** | **0.952 ± 0.025** | **0.865 ± 0.031** | **0.906 ± 0.018** |

The dataset is small and was published as a test set, so this is a supporting result. For reference,
Clink et al. (2025) report F1 0.86-0.87 on their Dakrong test set with models trained on Cambodian data.

## 5. Experiment 2: sound as a biodiversity measure (birds)

**Data.** WABAD, Dong Nai: 60 one-minute recordings with 4,541 expert annotations of 61 bird species.

**Question.** Müller et al. (2023) showed in Ecuador that sound-based measures track biodiversity recovery
(R² of 0.62 and above between sound-based measures and biodiversity). Can our pipeline give a similar "sensitivity score"?

**Method.** ResNet18 with one output per species (36 species annotated in at least 10 recordings), 1-second
windows, 5-fold cross-validation by recording. Baseline without learning: share of time-frequency cells
more than 3 dB above the recording's per-frequency median.

**Results.**

- Species detection per recording: macro F1 0.61 (precision 0.65, recall 0.76). Common species reach
  0.8-0.94; rare ones are poor.
- Predicted versus annotated species count per recording: r = 0.33, R² = 0.11, p = 0.013 (r = 0.36 when
  counting only the 36 modelled species).
- Acoustic activity index versus annotated count: r = 0.11, not significant.

![Richness](figures/exp2_richness.png)

**Honest reading.** The learned model carries more information about species richness than a loudness-type
index, but the link is weak. The model saw only 48 minutes of audio per fold, all from one site and one
season, where richness varies little (8 to 25 species). This experiment does not yet support using our
model output as a biodiversity score. The sensitivity score in the app should be presented as a design
that relies on published methods (Müller et al.) and on larger models such as BirdNET, not on this result.

## What the evidence supports, and what it does not

Supported:

- The Jeju pipeline transfers to forest sound: threat sounds (F1 0.95) and gibbon song (F1 0.91) recorded
  in Vietnam, with 51 to 87 positive examples.
- ImageNet transfer learning gives the most stable model with so little data: at 2x noise it keeps F1 0.86
  where the same network trained from scratch drops to 0.63.
- Da Nang's hydropower candidates are concentrated in its most forested communes, especially Trà Tập and
  Nam Trà My.

Not yet supported:

- A biodiversity score from our own model (Experiment 2 is weak).
- Anything about Da Nang's own soundscape: only two short recordings in the bundle are from Da Nang (Son Tra).
- Project-level impact: there are no dam coordinates.

## Related research used as evidence

| Study | What it shows |
|---|---|
| [Vu et al. 2024, Ecological Indicators](https://www.sciencedirect.com/science/article/pii/S1470160X24009580) | Smartphones at 64 sites in Chu Mom Ray recorded 115 gunshots at 30 sites; hunting peaked 10:00-14:00. CNNs reached F1 above 0.80, dropping to about 0.52 on data from Belize. |
| [Clink et al. 2025, Ecology and Evolution](https://pmc.ncbi.nlm.nih.gov/articles/PMC12259389/) | ImageNet-pretrained CNNs detect gibbon calls; F1 0.86-0.87 on the Vietnamese (Dakrong) test set. Transfer learning suits small datasets. |
| [Müller et al. 2023, Nature Communications](https://pmc.ncbi.nlm.nih.gov/articles/PMC10582010) | Soundscapes track biodiversity recovery in Ecuadorian forest. |
| [Sánchez-Giraldo et al. 2021, Perspectives in Ecology and Conservation](https://doi.org/10.1016/j.pecon.2021.04.003) | Around the Jaguas hydropower plant in Colombia, 31 recorders: five acoustic indices were significantly related to landscape ecological integrity. Sound monitoring has already been used next to a hydropower project. |
| [Yang et al. 2024, Environmental Research Letters](https://doi.org/10.1088/1748-9326/ad5dce) | Across the tropics, forest loss within small reservoirs exceeds that of large ones. Small hydropower is not automatically low-impact. |
| [Buřivalová et al. 2026, Global Change Biology](https://news.mongabay.com/2026/06/how-sound-can-reveal-what-satellite-images-miss/) | Sound reveals differences between logged and intact forest that satellite images miss. |
| [Tran & Vu 2020, via IUCN A.P.E.S. portal](https://wiki.iucnapesportal.org/index.php/Song_Thanh_Nature_Reserve) | Song Thanh holds the largest known *N. annamensis* population in Vietnam; main threats are hunting and logging. |

## Reproducing

Audio and rasters are not stored in this repository (about 800 MB). Sources and licences are listed in
[`data/README.md`](data/README.md). The ImageNet weights are the standard torchvision file
`resnet18-f37072fd.pth`.

```
pip install torch torchvision scipy scikit-learn soundfile rasterio shapely matplotlib pandas tabulate
cd scripts
python 01_map_analysis.py --communes <DaNang_communes.geojson> --projects ../data/hydropower_candidates.csv \
       --links ../data/hydropower_candidate_communes.csv --worldcover <folder with 4 tiles> --out ..
python 02_gunshot_features.py --data <gunshot folder> --out <work>
python 04_other_features.py --dongnai <folder> --gibbon <folder> --out <work>
python 03_gunshot_experiment.py --feat <work> --out <work>/res --models energy,basic_cnn
python 03_gunshot_experiment.py --feat <work> --out <work>/res --models resnet18_imagenet --weights resnet18-f37072fd.pth
python 05_gibbon_experiment.py --feat <work> --out <work>/res --models resnet18_imagenet,basic_cnn --weights resnet18-f37072fd.pth
python 06_dongnai_richness.py --feat <work> --out <work>/res --weights resnet18-f37072fd.pth
python 07_summarize.py --res <work>/res --out ..
```

Everything ran on a 4-core CPU without a GPU in about 1.5 hours.

## Update (23 Dec): cumulative pressure

The VKU team compiled Da Nang's existing small-hydropower plants from Decision 773/QD-UBND (2026), appendix XIV
(`data/hydropower_existing_small.csv`: 22 operating, 7 under construction). `scripts/09_cumulative_map.py` joins them
to the 13 candidates by commune (`results/commune_cumulative_hydro.csv`, `figures/map_cumulative_hydro.png`).

- 8 of the 11 candidate communes already have a small plant operating or under construction.
- Trà Tập: 4 operating (61 MW), 1 under construction (30 MW), 6 candidates (117 MW). Nam Trà My: 2 operating (48 MW), 4 candidates (91 MW).
- Operating plants give a capacity factor of about 41% (943.7 GWh from 262.8 MW), which supports the 40% used in the plan's emission estimate.

Protected areas at commune level (`data/protected_area_communes.csv`, sources: nbca.gov.vn; old-to-new commune names from the 2025 merger):
Ngoc Linh Nature Reserve lies in Trà Linh, Trà Tập, Nam Trà My and Trà Leng. These four communes hold 6 of the 13 candidates
(117 of 211 MW), 6 operating small plants (109 MW) and 3 under construction (77 MW). The Saola conservation area lies in
Avương, Đông Giang and Sông Kôn (1 candidate, 2 operating, 1 under construction). Song Thanh is drawn only as its published
coordinate range. Hatching marks whole communes, not reserve boundaries.

Verification of the VKU table (24 Dec): checked line by line against the original PDF of Decision 773/QD-UBND
(28 Feb 2026), appendix XIV, pages 37-46. All 29 rows (22 operating, 7 under construction) match in name, commune,
capacity, generation and start year. Original totals: 44 hydropower plants, 1,784.31 MW, 6,149.09 GWh; 12 medium/large
(1,335 MW); 32 small (449.31 MW) = 22 operating + 7 under construction (165.1 MW) + 3 in investment procedures (23 MW:
Trà Leng 1, Nước Lah 1, Nước Lah 2, not in the VKU table). The operating rows add up to 262.79 MW against a printed
261.21 MW in the original itself. Dak Di 1 is 28 MW now, with an upgrade to 30 MW listed separately. An Điềm II's 29.6 MW
is 15.6 MW operating plus a 14 MW expansion under construction.

Also from the original: adjusted PDP VIII allocates 373 MW of small hydropower for 2025-2030 and another 438.3 MW for
2031-2035 (cumulative 574 MW by 2030, 1,012.3 MW by 2035). It lists 13 upgrades of existing or under-construction plants
(258.3 MW in total, see `data/decision773_small_hydro_upgrades.csv`). New projects without an investor are not named and
"continue to be reviewed", to proceed only when environmental, land and other conditions are met and approved.

![Cumulative small hydropower by commune](figures/map_cumulative_hydro.png)
