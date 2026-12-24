"""Sound kept for the person who reviews an event (step 4).

Only windows the detector flagged are stored: quiet audio is dropped at ingest and never kept.
Seeded and sample events get a synthesised sound, flagged `synthetic`, so the review can be
rehearsed; the UI labels it simulated, not a field recording. Once fetched, three seeded events
play a real recording from an open dataset instead (`source`, see dataset.py); the UI names where
it was recorded and credits it. Clips are served to moderators and rangers only, never on public
pages, and never go into git.
"""

import io

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...models import Event, EventClip
from . import dataset

SR = 16000
MAX_SECONDS = 30  # a long merged event keeps its first 30 s
LISTENERS = ("moderator", "ranger")


def _pcm(w: np.ndarray) -> np.ndarray:
    return w if w.dtype == np.int16 else (np.clip(w, -1.0, 1.0) * 32767).astype(np.int16)


def encode(w: np.ndarray) -> bytes:
    buf = io.BytesIO()
    sf.write(buf, _pcm(w), SR, format="WAV", subtype="PCM_16")
    return buf.getvalue()


def _seconds(n: int) -> float:
    return round(n / SR, 2)


def keep(
    db: Session, ev: Event, w: np.ndarray, synthetic: bool = False, source: str | None = None
) -> EventClip:
    w = _pcm(w[: SR * MAX_SECONDS])
    clip = EventClip(event_id=ev.id, wav=encode(w), seconds=_seconds(len(w)), synthetic=synthetic)
    clip.source = source
    db.add(clip)
    return clip


def extend(db: Session, ev: Event, w: np.ndarray) -> None:
    """Append a merged window (kept as 16-bit samples, so nothing drifts); stops at MAX_SECONDS."""
    clip = db.get(EventClip, ev.id)
    if clip is None:
        keep(db, ev, w)
        return
    have, _ = sf.read(io.BytesIO(clip.wav), dtype="int16")
    room = SR * MAX_SECONDS - len(have)
    if room <= 0:
        return
    joined = np.concatenate([have, _pcm(w[:room])])
    clip.wav, clip.seconds = encode(joined), _seconds(len(joined))


def meta(db: Session, ev: Event) -> dict | None:
    q = select(EventClip.seconds, EventClip.synthetic, EventClip.source).where(EventClip.event_id == ev.id)
    row = db.execute(q).first()
    if row is None:
        return None
    out = {"seconds": row.seconds, "synthetic": row.synthetic}
    if row.source:  # a real recording from an open dataset: where it was made, credit and licence
        out["source"] = dataset.source_out(row.source)
    return out


# --- Synthesised sound for sample events (not recordings) ------------------------------------------


def _band(x: np.ndarray, lo: float | None, hi: float | None) -> np.ndarray:
    if lo and hi:
        sos = butter(4, [lo, hi], btype="bandpass", fs=SR, output="sos")
    elif hi:
        sos = butter(4, hi, btype="lowpass", fs=SR, output="sos")
    else:
        sos = butter(4, lo, btype="highpass", fs=SR, output="sos")
    return sosfilt(sos, x)


def _rms(x: np.ndarray, level: float) -> np.ndarray:
    return x / (np.sqrt(np.mean(x**2)) + 1e-12) * level


def _forest(rng, t):
    hum = _rms(_band(rng.normal(size=len(t)), None, 600), 0.006)
    insects = _band(rng.normal(size=len(t)), 4200, 5200) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t))
    return hum + _rms(insects, 0.003)


def _bang(rng, t):
    out = np.zeros_like(t)
    t0 = 0.4 * t[-1]
    for delay, gain in ((0.0, 1.0), (0.21, 0.28), (0.47, 0.1)):  # shot, then forest echoes
        d = np.maximum(t - t0 - delay, 0)  # zero before the onset, so the envelope is zero there
        env = (1 - np.exp(-d / 0.0015)) * np.exp(-d / 0.06)
        burst = rng.normal(size=len(t)) * env
        burst = burst if delay == 0 else _band(burst, None, 2500)
        out += gain * burst / (np.abs(burst).max() + 1e-12)
    return 0.85 * out / np.abs(out).max()


def _engine(rng, t):
    revs = np.clip(0.55 + 0.35 * np.sin(2 * np.pi * 0.12 * t) + 0.25 * np.sin(2 * np.pi * 0.8 * t), 0, 1)
    f = 85 + 70 * revs
    phase = 2 * np.pi * np.cumsum(f) / SR
    tone = sum(np.sin(k * phase) / k**0.7 for k in range(1, 14))
    rasp = rng.normal(size=len(t)) * (0.5 + 0.5 * np.sin(phase))
    sig = _band(tone / 4 + 0.3 * rasp, 70, 6000)
    fade = np.clip((t - 1.0) / 0.8, 0, 1) * np.clip((t[-1] - 0.6 - t) / 0.8, 0, 1)
    return 0.32 * sig / np.abs(sig).max() * fade


def _gibbon(rng, t):
    out = np.zeros_like(t)
    at = 0.8
    while at < t[-1] - 1.2:
        for i in range(7):  # a phrase of rising whoops that get shorter and higher
            dur = 0.85 - 0.08 * i
            d = t - at
            on = (d >= 0) & (d < dur)
            x = np.where(on, d / dur, 0)
            f = 650 + 120 * i + 900 * np.sin(np.pi * x) ** 1.5
            ph = 2 * np.pi * np.cumsum(np.where(on, f, 0)) / SR
            env = np.where(on, np.sin(np.pi * x) ** 2, 0)
            out += env * (np.sin(ph) + 0.25 * np.sin(2 * ph))
            at += dur + 0.12
        at += 1.6
    return 0.3 * out / (np.abs(out).max() + 1e-12)


def _dolphin(rng, t):
    out = np.zeros_like(t)
    for start, lo, hi in ((1.0, 4800, 7200), (3.4, 5200, 6800), (6.1, 4500, 7500), (8.8, 5000, 7000)):
        d = t - start
        on = (d >= 0) & (d < 0.9)
        x = np.where(on, d / 0.9, 0)
        f = lo + (hi - lo) * (0.5 - 0.5 * np.cos(2 * np.pi * 1.5 * x))  # up-down whistle
        ph = 2 * np.pi * np.cumsum(np.where(on, f, 0)) / SR
        out += np.where(on, np.sin(np.pi * x), 0) * np.sin(ph)
    clicks = np.zeros_like(t)
    for c in np.arange(4.6, 5.8, 0.035):  # a short click train
        i = int(c * SR)
        clicks[i : i + 4] = rng.normal(size=4)
    return 0.22 * out + 0.5 * clicks


def _sea(rng, t):
    return _rms(_band(rng.normal(size=len(t)), None, 300), 0.02)  # underwater swell


SOUNDS = {
    "loud_sound": _bang,
    "gunshot": _bang,
    "machinery": _engine,
    "chainsaw": _engine,
    "gibbon": _gibbon,
    "dolphin": _dolphin,
}


def synthesise(label: str, seconds: float = 12.0, seed: int | None = 0) -> np.ndarray:
    """A made-up sound for a sample event, never presented as a recording (stored synthetic)."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(SR * seconds)) / SR
    bed = _sea if label == "dolphin" else _forest
    w = bed(rng, t) + SOUNDS.get(label, _bang)(rng, t)
    return np.clip(w, -1.0, 1.0).astype(np.float32)
