# EcoListen evaluation notes

Use these results for the prototype discussion only. We reused the internal test split for model comparisons. The 57 clips per task are a small sample.

| Model | Threshold | TP | FP | FN | TN | Accuracy | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chainsaw FP_mixed | 0.60 | 10 | 4 | 5 | 38 | 84.2% | 66.7% | 69.0% |
| Engine/generator v04 | 0.87 | 7 | 0 | 6 | 44 | 89.5% | 53.8% | 70.0% |

On a separate 62-clip engine check, v04 flagged 14 of 20 positives and 7 of 42 comparison clips. The zero false positives above do not generalize.

For chainsaws at Sikosuo, Finland, 9 recordings from one site yielded 69 hits in 76 provisional positive windows (including idle) and 13 flags in 58 comparison windows. One uncertain window was excluded. These provisional labels need independent human review. We compared models on this material, so it cannot serve as a blind final test.

Da Nang and Quang Nam field performance remains unknown. Event recall and false alarms per verified target-absent hour remain unmeasured. To measure them, reserve new continuous recordings by site, date and original take, keep derivatives together, and have two listeners independently mark events and confirmed absence. Resolve disagreements before scoring. Exclude uncertain intervals. Lock thresholds and the event matching rule before testing.
