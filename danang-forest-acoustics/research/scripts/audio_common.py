"""Shared helpers: 1-second windows -> 128x128 spectrogram images, models, metrics."""
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from scipy.signal import spectrogram, resample_poly
from math import gcd

SR = 16000          # all experiments run at 16 kHz
WIN_S = 1.0         # window length in seconds
IMG = 128           # spectrogram image side, as in the Jeju experiment


def to_sr(x, sr):
    if x.ndim > 1:
        x = x.mean(axis=1)
    if sr != SR:
        g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g)
    return x.astype(np.float32)


def cut(x, start_s):
    n = int(WIN_S * SR); s = int(start_s * SR); w = x[s:s + n]
    if len(w) < n:
        w = np.pad(w, (0, n - len(w)))
    return w


def spec_image(w):
    """Linear-frequency spectrogram 0-8 kHz in dB, top 80 dB, scaled to 0..1, resized to 128x128."""
    _, _, S = spectrogram(w, fs=SR, nperseg=512, noverlap=512 - 125, mode="psd")
    S = 10 * np.log10(S + 1e-12); S = np.clip(S, S.max() - 80, S.max()); S = (S - S.min()) / (S.max() - S.min() + 1e-9)
    t = torch.from_numpy(S[::-1].copy())[None, None].float()
    return F.interpolate(t, size=(IMG, IMG), mode="bilinear", align_corners=False)[0, 0].numpy()


def gibbon_image(x, sr):
    """12-second clip -> 8 kHz -> one 128x128 spectrogram image (0-4 kHz), as used in Experiment 3."""
    if x.ndim > 1:
        x = x.mean(axis=1)
    g = gcd(sr, 8000); x = resample_poly(x, 8000 // g, sr // g).astype(np.float32)[: 12 * 8000]
    x = np.pad(x, (0, 12 * 8000 - len(x)))
    _, _, S = spectrogram(x, fs=8000, nperseg=512, noverlap=512 - 188, mode="psd")
    S = 10 * np.log10(S + 1e-12); S = np.clip(S, S.max() - 80, S.max()); S = (S - S.min()) / (S.max() - S.min() + 1e-9)
    t = torch.from_numpy(S[::-1].copy())[None, None].float()
    return F.interpolate(t, size=(IMG, IMG), mode="bilinear", align_corners=False)[0, 0].numpy()


def impulsiveness_db(w):
    """Energy-threshold baseline feature: loudest 50 ms frame relative to the median frame, in dB."""
    f = int(0.05 * SR); e = np.array([np.mean(w[i:i + f] ** 2) for i in range(0, len(w) - f + 1, f // 2)]) + 1e-12
    return float(10 * np.log10(e.max() / np.median(e)))


class BasicCNN(nn.Module):
    def __init__(self):
        super().__init__()
        def blk(i, o):
            return nn.Sequential(nn.Conv2d(i, o, 3, padding=1), nn.BatchNorm2d(o), nn.ReLU(), nn.MaxPool2d(2))
        self.f = nn.Sequential(blk(1, 16), blk(16, 32), blk(32, 64), blk(64, 64))
        self.h = nn.Sequential(nn.AdaptiveAvgPool2d(1), nn.Flatten(), nn.Dropout(0.3), nn.Linear(64, 1))

    def forward(self, x):
        return self.h(self.f(x)).squeeze(1)


class ResNet18TL(nn.Module):
    """torchvision ResNet18; ImageNet weights are loaded from a local file when given."""
    def __init__(self, weights_path=None):
        super().__init__()
        import torchvision
        m = torchvision.models.resnet18(weights=None)
        if weights_path:
            m.load_state_dict(torch.load(weights_path, map_location="cpu"))
        m.fc = nn.Linear(m.fc.in_features, 1); self.m = m
        self.register_buffer("mean", torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1))
        self.register_buffer("std", torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1))

    def forward(self, x):
        return self.m((x.repeat(1, 3, 1, 1) - self.mean) / self.std).squeeze(1)


def make_model(name, weights_path=None):
    if name == "basic_cnn":
        return BasicCNN()
    if name == "resnet18_imagenet":
        assert weights_path, "ImageNet weights file required"
        return ResNet18TL(weights_path)
    if name == "resnet18_scratch":
        return ResNet18TL(None)
    raise ValueError(name)


def train_predict(name, Xtr, ytr, Xva, yva, Xte_list, seed, weights_path=None, epochs=20, lr=1e-3, bs=32, log=None,
                  return_model=False):
    """Train with class-weighted BCE, keep the epoch with the best validation F1, pick the threshold on
    validation, and return (threshold, [test probabilities for each array in Xte_list]).
    With return_model=True the trained model is returned as a third value."""
    torch.manual_seed(seed); np.random.seed(seed)
    model = make_model(name, weights_path)
    opt = torch.optim.AdamW(model.parameters(), lr=lr if name == "basic_cnn" else 3e-4, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, epochs)
    pw = torch.tensor(float((ytr == 0).sum() / max((ytr == 1).sum(), 1)))
    Xt = torch.from_numpy(Xtr)[:, None]; yt = torch.from_numpy(ytr).float()
    Xv = torch.from_numpy(Xva)[:, None]
    best = (-1, None, 0.5)
    for ep in range(epochs):
        model.train(); perm = torch.randperm(len(Xt))
        for i in range(0, len(perm), bs):
            idx = perm[i:i + bs]
            if len(idx) < 2:
                continue
            xb = Xt[idx]
            sh = np.random.randint(-8, 9)            # small random time shift
            xb = torch.roll(xb, sh, dims=3)
            loss = F.binary_cross_entropy_with_logits(model(xb), yt[idx], pos_weight=pw)
            opt.zero_grad(); loss.backward(); opt.step()
        sched.step()
        pv = predict(model, Xv)
        th, f1 = best_threshold(yva, pv)
        if f1 > best[0] or (f1 == best[0] and ep >= epochs // 2):
            best = (f1, {k: v.clone() for k, v in model.state_dict().items()}, th)
        if log:
            log(f"    ep{ep + 1:02d} val_f1={f1:.3f} th={th:.2f}")
    model.load_state_dict(best[1])
    out = [predict(model, torch.from_numpy(X)[:, None]) for X in Xte_list]
    return (best[2], out, model) if return_model else (best[2], out)


@torch.no_grad()
def predict(model, X, bs=128):
    model.eval()
    return torch.cat([torch.sigmoid(model(X[i:i + bs])) for i in range(0, len(X), bs)]).numpy()


def best_threshold(y, p):
    best = (0.5, -1.0)
    for th in np.unique(np.round(np.concatenate([p, np.linspace(0.05, 0.95, 19)]), 3)):
        f1 = prf(y, p >= th)["f1"]
        if f1 > best[1]:
            best = (float(th), f1)
    return best


def prf(y, yhat):
    y = np.asarray(y).astype(bool); yhat = np.asarray(yhat).astype(bool)
    tp = int((y & yhat).sum()); fp = int((~y & yhat).sum()); fn = int((y & ~yhat).sum()); tn = int((~y & ~yhat).sum())
    pr = tp / (tp + fp) if tp + fp else 0.0; rc = tp / (tp + fn) if tp + fn else 0.0
    return dict(accuracy=(tp + tn) / max(len(y), 1), precision=pr, recall=rc,
                f1=2 * pr * rc / (pr + rc) if pr + rc else 0.0, tp=tp, fp=fp, fn=fn, tn=tn)
