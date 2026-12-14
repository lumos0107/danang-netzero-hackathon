### Experiment 1: gunshot detection, authors' test split (19 gunshots, 129 noise, 19 same-recording background)

| Method                       |   Runs | Accuracy      | Precision     | Recall        | F1            | False alarms, same-recording background   | 5-fold CV F1   | 5-fold CV precision   | 5-fold CV recall   |
|:-----------------------------|-------:|:--------------|:--------------|:--------------|:--------------|:------------------------------------------|:---------------|:----------------------|:-------------------|
| Energy threshold             |      1 | 0.790         | 0.310         | 0.684         | 0.426         | 16%                                       | 0.449          | 0.323                 | 0.736              |
| Basic CNN (from scratch)     |      5 | 0.910 ± 0.020 | 0.612 ± 0.084 | 0.663 ± 0.086 | 0.629 ± 0.053 | 33%                                       | 0.631          | 0.590                 | 0.678              |
| ResNet18 (from scratch)      |      3 | 0.982 ± 0.005 | 0.981 ± 0.026 | 0.860 ± 0.050 | 0.915 ± 0.025 | 0%                                        | n/a            | n/a                   | n/a                |
| ResNet18 (ImageNet transfer) |      5 | 0.988 ± 0.000 | 0.947         | 0.947         | 0.947         | 0%                                        | 0.920          | 0.910                 | 0.931              |

### Background-control ablation

| Method                       | F1 with control   | F1 without control   | False alarms on same-recording background, with control   | without control   |
|:-----------------------------|:------------------|:---------------------|:----------------------------------------------------------|:------------------|
| Basic CNN (from scratch)     | 0.629 ± 0.053     | 0.606 ± 0.017        | 33%                                                       | 54%               |
| ResNet18 (from scratch)      | 0.915 ± 0.025     | 0.738 ± 0.011        | 0%                                                        | 53%               |
| ResNet18 (ImageNet transfer) | 0.947             | 0.796 ± 0.036        | 0%                                                        | 40%               |

### Experiment 4: F1 under added forest noise

| Method                       | Clean         | Noise x1      | Noise x2      | Noise x4      |
|:-----------------------------|:--------------|:--------------|:--------------|:--------------|
| Energy threshold             | 0.426         | 0.303         | 0.231         | 0.222         |
| Basic CNN (from scratch)     | 0.629 ± 0.053 | 0.447 ± 0.060 | 0.312 ± 0.031 | 0.252 ± 0.029 |
| ResNet18 (from scratch)      | 0.915 ± 0.025 | 0.827 ± 0.074 | 0.631 ± 0.181 | 0.316 ± 0.150 |
| ResNet18 (ImageNet transfer) | 0.947         | 0.903 ± 0.013 | 0.858 ± 0.052 | 0.590 ± 0.029 |

### Experiment 3: gibbon calls, Dakrong (5-fold CV by recording, 3 repeats, 52 gibbon / 174 other)

| Method                       | Accuracy      | Precision     | Recall        | F1            |
|:-----------------------------|:--------------|:--------------|:--------------|:--------------|
| Basic CNN (from scratch)     | 0.695 ± 0.026 | 0.378 ± 0.042 | 0.506 ± 0.071 | 0.432 ± 0.050 |
| ResNet18 (ImageNet transfer) | 0.959 ± 0.008 | 0.952 ± 0.025 | 0.865 ± 0.031 | 0.906 ± 0.018 |

### Experiment 2: species richness from sound, Dong Nai (resnet18_imagenet)

```json
{
 "model": "resnet18_imagenet",
 "n_recordings": 60,
 "n_species_total": 61,
 "n_species_modelled": 36,
 "richness_true_mean": 15.716666666666667,
 "richness_pred_mean": 16.516666666666666,
 "model_vs_true": {
  "pearson_r": 0.3295249608940823,
  "r2": 0.10858669985224646,
  "spearman": 0.3205423932294161,
  "p": 0.01252670387143278
 },
 "activity_vs_true": {
  "pearson_r": 0.10998450878607997,
  "r2": 0.012096592172915303,
  "spearman": 0.1619676780915898,
  "p": 0.21631459711948514
 },
 "species_detection": {
  "macro_f1": 0.6057250739423153,
  "micro_precision": 0.6478304742684158,
  "micro_recall": 0.7561837455830389
 }
}
```
