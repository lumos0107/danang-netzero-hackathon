"""Loudness-threshold detector, used until the ONNX models are delivered.

It only knows that there was a sudden loud sound. On the team's gunshot test set the same
energy baseline reached F1 0.43 (architecture doc), so it must never be presented as species or
threat detection. The feature is the team's `impulsiveness_db` from research/scripts/audio_common.py.
"""

from dataclasses import dataclass

import numpy as np

SR = 16000
FRAME_S = 0.05


@dataclass
class LoudnessResult:
    impulsiveness_db: float  # loudest 50 ms frame relative to the median frame
    peak_dbfs: float  # loudest 50 ms frame, dB full scale
    noise_db: float  # median 50 ms frame, dB full scale (room / forest background)
    detected: bool


def _frame_energy(w: np.ndarray, sr: int) -> np.ndarray:
    f = max(int(FRAME_S * sr), 1)
    hop = max(f // 2, 1)
    if len(w) < f:
        w = np.pad(w, (0, f - len(w)))
    return np.array([np.mean(w[i : i + f] ** 2) for i in range(0, len(w) - f + 1, hop)]) + 1e-12


def impulsiveness_db(w: np.ndarray, sr: int = SR) -> float:
    e = _frame_energy(w, sr)
    return float(10 * np.log10(e.max() / np.median(e)))


def analyse(w: np.ndarray, sr: int, min_impulsiveness_db: float, min_peak_dbfs: float) -> LoudnessResult:
    e = _frame_energy(w.astype(np.float64), sr)
    imp = float(10 * np.log10(e.max() / np.median(e)))
    peak = float(10 * np.log10(e.max()))
    noise = float(10 * np.log10(np.median(e)))
    return LoudnessResult(imp, peak, noise, imp >= min_impulsiveness_db and peak >= min_peak_dbfs)
