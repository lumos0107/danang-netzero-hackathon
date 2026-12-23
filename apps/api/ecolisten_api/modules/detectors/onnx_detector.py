"""Slot for the team's ONNX detectors (gunshot_resnet18, gibbon_resnet18).

The research team exports them with research/scripts/08_export_models.py:
input float32 [N, 1, 128, 128] spectrogram image scaled 0..1, output [N] logits.
Drop the .onnx files and model_card.json into models/files/ and list them in models/registry.json
with their SHA-256. A model loads only when its file exists and its hash matches.

Preprocessing mirrors audio_common.spec_image without PyTorch. The bilinear resize uses
scipy.ndimage.zoom, which is close to but not bit-identical with torch F.interpolate:
check scores against predict_audio.py on the same clip before trusting them.
"""

import hashlib
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.ndimage import zoom
from scipy.signal import spectrogram

from ...config import get_settings

IMG = 128
SR = 16000


@dataclass
class ModelEntry:
    name: str
    label: str
    file: str
    sha256: str
    threshold: float
    window_s: float
    status: str  # missing, hash_mismatch, ready


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def registry() -> list[ModelEntry]:
    root = get_settings().models_dir
    reg = root / "registry.json"
    if not reg.is_file():
        return []
    out = []
    for m in json.loads(reg.read_text(encoding="utf-8")).get("models", []):
        path = root / "files" / m["file"]
        if not path.is_file():
            status = "missing"
        elif m.get("sha256") and _sha256(path) != m["sha256"]:
            status = "hash_mismatch"
        else:
            status = "ready"
        out.append(
            ModelEntry(
                m["name"], m["label"], m["file"], m.get("sha256", ""), m["threshold"], m["window_s"], status
            )
        )
    return out


def spec_image(w: np.ndarray) -> np.ndarray:
    """Linear-frequency spectrogram 0-8 kHz in dB, top 80 dB, scaled 0..1, resized to 128x128."""
    _, _, s = spectrogram(w, fs=SR, nperseg=512, noverlap=512 - 125, mode="psd")
    s = 10 * np.log10(s + 1e-12)
    s = np.clip(s, s.max() - 80, s.max())
    s = (s - s.min()) / (s.max() - s.min() + 1e-9)
    s = s[::-1]
    return zoom(s, (IMG / s.shape[0], IMG / s.shape[1]), order=1).astype(np.float32)


@lru_cache(maxsize=4)
def _session(path: str):
    import onnxruntime as ort

    return ort.InferenceSession(path, providers=["CPUExecutionProvider"])


def active_model() -> ModelEntry | None:
    """First ready 1-second model (gunshot), or None. Gibbon needs 12-s windows: not used live yet."""
    for m in registry():
        if m.status == "ready" and m.window_s <= 1.0:
            return m
    return None


def score(model: ModelEntry, w16k: np.ndarray) -> float:
    n = int(model.window_s * SR)
    w = np.pad(w16k[:n], (0, max(0, n - len(w16k))))
    x = spec_image(w)[None, None]
    sess = _session(str(get_settings().models_dir / "files" / model.file))
    logit = sess.run(None, {sess.get_inputs()[0].name: x})[0].reshape(-1)[0]
    return float(1 / (1 + np.exp(-logit)))
