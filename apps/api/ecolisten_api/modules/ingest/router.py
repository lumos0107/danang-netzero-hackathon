"""Audio chunks from the browser microphone (the laptop acts as the recording station).

The browser sends ~1-second 16-bit PCM WAV chunks. Each chunk is scored by the ONNX gunshot model
when its file is present, otherwise by the loudness threshold. Detections within merge_gap_s of an
open event from the same station extend that event (step 3: merge nearby windows). The flagged
windows are kept for the reviewer to hear (events.clips); quiet chunks are never stored.
"""

import io
from datetime import UTC, datetime, timedelta
from math import gcd

import numpy as np
import soundfile as sf
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from scipy.signal import resample_poly
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...config import region_config
from ...db import get_db
from ...models import Event, Station, aware
from ..detectors import loudness, onnx_detector
from ..events import clips, service
from ..events.router import event_out

router = APIRouter(prefix="/api", tags=["ingest"])
MAX_BYTES = 2_000_000


def to_mono_16k(data: np.ndarray, sr: int) -> np.ndarray:
    if data.ndim > 1:
        data = data.mean(axis=1)
    if sr != 16000:
        g = gcd(sr, 16000)
        data = resample_poly(data, 16000 // g, sr // g)
    return data.astype(np.float32)


@router.get("/detector/status")
def detector_status(region: str = "da-nang"):
    cfg = region_config(region)["detector"]
    models = onnx_detector.registry()
    active = onnx_detector.active_model()
    return {
        "active": active.name if active else "loudness_threshold",
        "loudness": {
            "min_impulsiveness_db": cfg["min_impulsiveness_db"],
            "min_peak_dbfs": cfg["min_peak_dbfs"],
            "f1_gunshot": cfg["loudness_f1_gunshot"],
        },
        "models": [{"name": m.name, "label": m.label, "status": m.status} for m in models],
    }


@router.post("/ingest/audio")
async def ingest_audio(
    file: UploadFile = File(...),
    station_id: str = Form("MIC-LAPTOP"),
    region: str = Form("da-nang"),
    db: Session = Depends(get_db),
):
    raw = await file.read()
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "chunk_too_large")
    try:
        data, sr = sf.read(io.BytesIO(raw), dtype="float32")
    except Exception as e:  # noqa: BLE001 - any decode failure is a bad request
        raise HTTPException(400, "unreadable_audio") from e
    st = db.get(Station, station_id)
    if not st:
        raise HTTPException(404, "station_not_found")
    try:
        cfg = region_config(region)["detector"]
    except KeyError as e:
        raise HTTPException(404, "region_not_found") from e

    w = to_mono_16k(data, sr)
    end = datetime.now(UTC)
    start = end - timedelta(seconds=len(w) / 16000)
    res = loudness.analyse(w, 16000, cfg["min_impulsiveness_db"], cfg["min_peak_dbfs"])
    model = onnx_detector.active_model()
    if model:
        conf = onnx_detector.score(model, w)
        detected, label, detector, score = conf >= model.threshold, model.label, model.name, conf
    else:
        conf, detected, label, detector, score = (
            None,
            res.detected,
            "loud_sound",
            "loudness_threshold",
            res.impulsiveness_db,
        )

    st.last_upload = end
    out = {
        "detector": detector,
        "score": round(score, 2),
        "peak_dbfs": round(res.peak_dbfs, 1),
        "noise_db": round(res.noise_db, 1),
        "detected": bool(detected),
        "event": None,
        "merged": False,
    }
    if not detected:
        db.commit()  # below the threshold: the sound is skipped, nothing is stored
        return out

    gap = timedelta(seconds=cfg["merge_gap_s"])
    q = (
        select(Event)
        .where(
            Event.station_id == station_id,
            Event.status == "open",
            Event.step == 4,
            Event.source == "microphone",
        )
        .order_by(Event.end.desc())
        .limit(1)
    )
    last = db.scalars(q).first()
    if last and start - aware(last.end) <= gap:
        ev = service.extend(db, last, end, score)
        clips.extend(db, ev, w)
        out["merged"] = True
    else:
        ev = service.create_detected(
            db,
            region=region,
            station_id=station_id,
            project_id=st.project_id,
            label=label,
            detector=detector,
            score=score,
            confidence=conf,
            noise_db=res.noise_db,
            peak_dbfs=res.peak_dbfs,
            start=start,
            end=end,
            source="microphone",
        )
        clips.keep(db, ev, w)
    db.commit()
    out["event"] = event_out(db, ev)
    return out
