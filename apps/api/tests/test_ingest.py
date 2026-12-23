import io

import numpy as np
import soundfile as sf


def wav(signal: np.ndarray, sr: int = 48000) -> bytes:
    buf = io.BytesIO()
    sf.write(buf, signal.astype(np.float32), sr, format="WAV", subtype="PCM_16")
    return buf.getvalue()


def quiet(sr=48000):
    return np.random.default_rng(1).normal(0, 0.002, sr)


def click(sr=48000):
    x = quiet(sr)
    x[sr // 2 : sr // 2 + 2000] += np.hanning(2000) * 0.7
    return x


def post(client, signal):
    return client.post(
        "/api/ingest/audio",
        files={"file": ("c.wav", wav(signal), "audio/wav")},
        data={"station_id": "MIC-LAPTOP", "region": "da-nang"},
    )


def test_silence_creates_no_event(client):
    out = post(client, quiet()).json()
    assert out["detected"] is False and out["event"] is None


def test_click_creates_one_event_at_review(client):
    out = post(client, click()).json()
    assert out["detected"] and out["detector"] == "loudness_threshold"
    assert out["event"]["step"] == 4 and out["event"]["source"] == "microphone"


def test_clicks_within_merge_gap_become_one_event(client):
    codes = {post(client, click()).json()["event"]["code"] for _ in range(3)}
    assert len(codes) == 1
    ev = client.get(f"/api/events/{codes.pop()}").json()
    assert ev["windows"] == 3


def test_detector_status_reports_missing_models(client):
    s = client.get("/api/detector/status").json()
    assert s["active"] == "loudness_threshold"
    assert {m["status"] for m in s["models"]} == {"missing"}


def test_garbage_audio_is_rejected(client):
    r = client.post("/api/ingest/audio", files={"file": ("x.wav", b"not audio", "audio/wav")})
    assert r.status_code == 400
