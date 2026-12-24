"""P0-30: once fetched, sample events play real recordings from open datasets (CC BY 4.0).

The recordings are never in git: a fetch command downloads only the listed WAV files from Zenodo (HTTP
range requests into the archives) and checks each against its SHA-256. Without them, or when a file
does not match, the seed keeps the synthesised sound. The event stays a simulated sample either way.
"""

import dataclasses
import hashlib
import io
import re
import zipfile

import numpy as np
import pytest
import soundfile as sf
from conftest import as_
from sqlalchemy import select

from ecolisten_api.db import Base, SessionLocal, engine
from ecolisten_api.models import Event, EventClip
from ecolisten_api.modules.events import dataset
from ecolisten_api.seed import seed_reference, seed_sample


def stand_in(seconds: float, seed: int) -> bytes:
    """A WAV standing in for a dataset file: quiet noise with one burst."""
    rng = np.random.default_rng(seed)
    x = rng.normal(0, 0.01, int(16000 * seconds)).astype(np.float32)
    x[8000:8400] += 0.2
    buf = io.BytesIO()
    sf.write(buf, x, 16000, format="WAV", subtype="PCM_16")
    return buf.getvalue()


@pytest.fixture()
def stand_ins(monkeypatch, tmp_path):
    files = {c.key: stand_in(4 if c.label == "gunshot" else 12, i) for i, c in enumerate(dataset.CLIPS)}
    patched = tuple(
        dataclasses.replace(c, sha256=hashlib.sha256(files[c.key]).hexdigest()) for c in dataset.CLIPS
    )
    monkeypatch.setattr(dataset, "CLIPS", patched)
    monkeypatch.setattr(dataset, "BY_KEY", {c.key: c for c in patched})
    monkeypatch.setattr(dataset, "folder", lambda: tmp_path)
    return files, tmp_path


def reseed():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        seed_reference(s)
        seed_sample(s)
        s.commit()


def test_catalogue_is_vietnamese_open_and_pinned():
    assert {c.label for c in dataset.CLIPS} == {"gunshot", "gibbon"}
    for c in dataset.CLIPS:
        assert c.licence == "CC BY 4.0" and re.fullmatch(r"[0-9a-f]{64}", c.sha256)
        assert c.member.endswith(".wav") and c.place in ("chu_mom_ray", "dakrong")
        assert c.url == f"https://doi.org/10.5281/zenodo.{c.record}"
        if c.label == "gunshot":  # the Vietnam-only folder, not the set mixed with Belize recordings
            assert c.record == "13893977" and "/imagesvietnamunbalanced_clips/" in c.member
        else:
            assert c.record == "12706803" and c.member.startswith("ValidationClipsVietnam/Gibbon/")


def test_fetch_takes_only_the_listed_files_and_checks_them(stand_ins, tmp_path):
    files, _ = stand_ins
    rng = np.random.default_rng(1)
    archives: dict[str, bytes] = {}
    for url in {c.download for c in dataset.CLIPS}:
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("other/big.wav", rng.bytes(2_000_000))  # never needed: must not be downloaded
            for c in dataset.CLIPS:
                if c.download == url:
                    z.writestr(c.member, files[c.key])
        archives[url] = buf.getvalue()
    asked = []

    def ranged(url, start, end):
        asked.append(end - start + 1)
        body = archives[url]
        return body[start : end + 1], len(body)

    out = tmp_path / "out"
    first = dataset.fetch_all(out, opener=ranged)
    assert [s for _, s in first] == ["fetched"] * len(dataset.CLIPS)
    for c in dataset.CLIPS:
        assert (out / f"{c.key}.wav").read_bytes() == files[c.key]
    assert sum(asked) < 2_000_000 * len(archives) / 2

    asked.clear()
    assert [s for _, s in dataset.fetch_all(out, opener=ranged)] == ["kept"] * len(dataset.CLIPS)
    assert asked == []

    bad = dataset.CLIPS[0]
    (out / f"{bad.key}.wav").unlink()
    dataset.BY_KEY[bad.key] = dataclasses.replace(bad, sha256="0" * 64)
    dataset.CLIPS = (dataset.BY_KEY[bad.key], *dataset.CLIPS[1:])
    statuses = dict(dataset.fetch_all(out, opener=ranged))
    assert statuses[bad.key] == "bad_checksum" and not (out / f"{bad.key}.wav").exists()


def test_seed_plays_real_recordings_once_fetched(client, stand_ins):
    files, folder = stand_ins
    for key, body in files.items():
        (folder / f"{key}.wav").write_bytes(body)
    reseed()
    with SessionLocal() as s:
        rows = s.execute(select(Event, EventClip).join(EventClip, EventClip.event_id == Event.id)).all()
        real = {ev.code: (ev, clip) for ev, clip in rows if clip.source}
        assert {clip.source for _, clip in real.values()} == {c.key for c in dataset.CLIPS}
        assert {ev.label for ev, _ in real.values()} == {"loud_sound", "gibbon"}
        assert all(ev.detector == "simulated_sample" and not clip.synthetic for ev, clip in real.values())
        others = [(ev, clip) for ev, clip in rows if not clip.source]
        # machinery, the dolphin and the false alarm (a falling branch) keep the synthesised sound
        assert {ev.label for ev, _ in others} >= {"machinery", "dolphin", "loud_sound"}
        assert all(clip.synthetic for _, clip in others)
        shot = next(code for code, (_, clip) in real.items() if clip.source == "chu-mom-ray-gunshot")

    staff = as_(client, "ha-le")
    clip = staff.get(f"/api/events/{shot}").json()["clip"]
    assert clip == {
        "seconds": 4.0,
        "synthetic": False,
        "source": {
            "key": "chu-mom-ray-gunshot",
            "place": "chu_mom_ray",
            "year": 2019,
            "citation": "Vu, Phan, Le & Clink (2024)",
            "licence": "CC BY 4.0",
            "url": "https://doi.org/10.5281/zenodo.13893977",
        },
    }
    x, sr = sf.read(io.BytesIO(staff.get(f"/api/events/{shot}/clip").content))
    assert sr == 16000 and abs(20 * np.log10(np.abs(x).max()) - dataset.PLAYBACK_PEAK_DBFS) < 0.5


def test_missing_or_altered_file_keeps_the_synthesised_sound(client, stand_ins):
    files, folder = stand_ins
    gunshot = dataset.CLIPS[0].key
    (folder / f"{gunshot}.wav").write_bytes(files[gunshot] + b"x")  # altered; the gibbon files are missing
    reseed()
    with SessionLocal() as s:
        assert all(c.synthetic and c.source is None for c in s.scalars(select(EventClip)))
