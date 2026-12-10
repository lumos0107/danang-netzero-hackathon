# Jeju's Task for Net-Zero, Discarded Power: AI Forecasting and Power Reallocation

Team Surplus Rescue, Seung-Jun Kang, Department of Computer Engineering, Jeju National University
AI Colloquium Regional Problem-Solving Competition (Living Lab), Fall 2026. Updated Dec 9, 2026.

**Start with [1_Summary.pdf](1_Summary.pdf) (2 pages).**

## Files

| File | What it is |
|---|---|
| [1_Summary.pdf](1_Summary.pdf) | Short summary of the project (2 pages) |
| [2_Poster.pdf](2_Poster.pdf) | Competition poster, English version |
| [3_Report.pdf](3_Report.pdf) | Full result report, English translation of the Korean report (50 pages, 21 figures) |
| [4_Code_Analysis/curtailment_analysis.ipynb](4_Code_Analysis/curtailment_analysis.ipynb) | Analysis notebook with all code and saved results. GitHub shows it directly. |
| [4_Code_Analysis/curtailment_analysis.html](4_Code_Analysis/curtailment_analysis.html) | The same notebook as a web page. Download it and open it in a browser. |
| [4_Code_Analysis/nb_helpers.py](4_Code_Analysis/nb_helpers.py) | Helper functions used by the notebook |

## Notes

- The notebook walks through the core analysis in 7 steps: problem and data, evidence of
  curtailment, forecast model, allocation simulator, outage tests, sizing by absorption target,
  and conclusion.
- The notebook loads the project's own analysis scripts and raw data, which are not in this
  folder (many of their file names are in Korean). So it will not run as it is, but every
  result, table and figure is saved inside the file.
- All numbers are simulation estimates from past data, not forecasts of the future.
  Money is in Korean won (KRW).

## Reading notes for the poster and report

- The absorption rates differ across the files because the equipment and method differ.
  See the blue box on page 2 of 1_Summary.pdf.
- "Today's fixed reservation" in the poster conclusion is a rule we assumed as a baseline
  (the same amount every day in set months and hours, chosen from 72 candidates; report
  Table 3-7). It is not the real operation of Jeju's ESS.
- Poster Table 3, row "Forecast missed" (reserved 40, actual 0): this is a false alarm.
  Curtailment was expected but did not happen, so the whole reservation was unused.
- Poster Table 6, Accuracy 93.2%: most hours have no curtailment, so always answering
  "no curtailment" already gives 93.9% (3,403 of 3,624 hours). Look at precision and
  recall instead.
- Poster Table 5: XGBoost (10.47) is slightly lower than our model (10.66), but every
  difference is within its 95% interval (report Table 3-11), so no model was clearly better.
- Poster Figure 2 (Figure 1 in the summary): "renewables" include the wind that was
  curtailed, so at midday renewables + thermal add up to more than demand.
- Report page 3, "Linked special lecture": a required field of the competition form,
  not part of the analysis.

## Terms

| Term | Meaning |
|---|---|
| ESS | Energy storage system (large batteries) |
| Committed ESS | 148 MW / 752 MWh = 68 MW operating now + Gasi-ri 40 MW (completion deadline: end of 2026) + 40 MW from the 2nd round of 2025 |
| J | Objective: absorbed energy − 0.2 × unused reservation (MWh) |
| Multiplier | Reservation = day-ahead forecast × multiplier. Needed because the forecast total was far below the real total (0.14 times in 2022, 0.64 in 2023) |
| JMA | Japan Meteorological Agency. Its forecasts are used through Open-Meteo. |
| Bidding system | Jeju's renewable energy bidding market, a pilot since June 2024. Output that plants reduce through bidding is not counted as official curtailment. |
| HVDC | Undersea DC lines between Jeju and the mainland |
| PPO | A reinforcement learning algorithm (Proximal Policy Optimization) |
| RMSE | Root mean square error of the hourly forecast (MWh) |

## Code

In the notebook, `M.simulate(mix, days, method, params)` runs the allocation simulator.

| Argument or key | Meaning |
|---|---|
| `method` 1 | Fixed reservation with no forecast |
| `method` 2 | Day-ahead forecast |
| `method` 3 | Day-ahead forecast + 08:00 same-day update |
| `params` | `k1` = day-ahead multiplier, `k2` = update multiplier, `prop` = True for capacity-proportional allocation |
| returns `got` | Absorbed energy (MWh) |
| returns `miss` | Unused reservation (MWh) |
| returns `left` | Curtailed energy not absorbed (MWh) |
| returns `rate` | got ÷ curtailed |
| returns `J` | Objective |

The full code (forecast model and simulator) is available if you need it. Its comments are in Korean.
