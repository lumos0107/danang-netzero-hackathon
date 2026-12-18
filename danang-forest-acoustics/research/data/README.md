# Data sources

Only the two small hydropower tables are stored here. Download everything else from the original source.

**Team copy (all audio and map files in one archive):** https://drive.google.com/file/d/1gnW-LJTYS_L52iYpbnY6RO35CAMU7dOo/view?usp=sharing

The archive is for team use in this project. The Dong Nai bird recordings are for non-commercial research only, and every dataset must be credited to its original source below.

| Data | Used for | Source | Licence |
|---|---|---|---|
| `hydropower_candidates.csv`, `hydropower_candidate_communes.csv` | Map analysis | Transcribed from Da Nang plan 417/KH-UBND (18 Aug 2026), annex II, p. 15: https://cttdt.danangportal.gov.vn/documents/37638/164901/417.KH.UBND.18.08.2026.signed.signed.pdf#page=15 | Public government document |
| Commune boundaries (93 units, `adm1_pcode = VNM.016`) | Map analysis | Viet Nam Subnational Administrative Boundaries (COD-AB), HDX: https://data.humdata.org/dataset/cod-ab-vnm | CC BY 3.0 IGO |
| ESA WorldCover 2021 v200, tiles N12E105, N12E108, N15E105, N15E108 | Map analysis | https://worldcover2021.esa.int/download | CC BY 4.0. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium |
| Gunshot clips, Chu Mom Ray National Park (729 WAV) | Experiments 1 and 4 | Vu, Phan, Le & Clink (2024), https://doi.org/10.5281/zenodo.13893977 (folder `imagesvietnamunbalanced_clips`) | CC BY 4.0 |
| Gibbon clips, Dakrong Nature Reserve (228 WAV) | Experiment 3 | Clink et al. (2024), https://doi.org/10.5281/zenodo.12706803 (`ValidationClipsVietnam`) | CC BY 4.0 |
| Bird recordings and annotations, Dong Nai (60 WAV) | Experiment 2 | WABAD, https://zenodo.org/records/17293588 (`DONG.zip`) | Rights field says CC BY 4.0, description says CC BY-NC 4.0: treat as non-commercial research use |

Notes on the hydropower tables: 13 rows are candidate projects "under review" (211 MW in total), not approved
or operating plants. 373 MW is the plan's ceiling for additional small hydropower in 2026-2030. The plan gives
communes, not coordinates. Sum capacity from `hydropower_candidates.csv` only: the commune table repeats
projects that span two communes.
