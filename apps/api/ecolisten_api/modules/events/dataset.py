"""Real recordings from open datasets, played behind the sample events (P0-30).

Three clips, the same data the team's research used (danang-forest-acoustics/research/data/README.md):

* a gunshot recorded with a smartphone in Chư Mom Ray National Park, 2019:
  Vu, Phan, Le & Clink (2024), https://doi.org/10.5281/zenodo.13893977, CC BY 4.0;
* two gibbon songs from Đakrông Nature Reserve (Quảng Trị), 2021:
  Clink et al. (2024), https://doi.org/10.5281/zenodo.12706803, CC BY 4.0.

They were recorded there, not at the demo recorders: the events stay simulated samples, and the UI says
where each sound comes from, with the credit and licence CC BY asks for. Changes made: resampled to
16 kHz mono if needed and the level raised so the loudest sample is at -3 dBFS.

The files are never in git. `python -m ecolisten_api.fetch_clips` downloads only these WAV files: it
reads the zip index at the end of each Zenodo archive with HTTP range requests, then just the listed
members (a few MB of requests instead of the 470 MB archives), and keeps a file only when its SHA-256 matches.
"""

import hashlib
import io
import urllib.request
import zipfile
from collections.abc import Callable
from dataclasses import dataclass
from math import gcd
from pathlib import Path
from urllib.parse import quote

import numpy as np

from ...config import get_settings

ZENODO_FILE = "https://zenodo.org/api/records/{record}/files/{archive}/content"
SR = 16000
PLAYBACK_PEAK_DBFS = -3.0


@dataclass(frozen=True)
class DatasetClip:
    key: str
    label: str  # what the recording is; the loudness detector itself never names a sound
    record: str  # Zenodo record id
    archive: str
    member: str
    sha256: str
    place: str  # message key clip.places.<place>
    year: int
    citation: str
    licence: str = "CC BY 4.0"

    @property
    def url(self) -> str:
        return f"https://doi.org/10.5281/zenodo.{self.record}"

    @property
    def download(self) -> str:
        return ZENODO_FILE.format(record=self.record, archive=quote(self.archive, safe="()"))


CLIPS: tuple[DatasetClip, ...] = (
    DatasetClip(
        key="chu-mom-ray-gunshot",
        label="gunshot",
        record="13893977",
        archive="clipsforzenodo.zip",
        member="clipsforzenodo/imagesvietnamunbalanced_clips/test/gunshot/gunshot_20191119_150040_1_.wav",
        sha256="1b7a4366642e78750e74de2bb13ed877c01ff80d6130290c61083f47b7a61447",
        place="chu_mom_ray",
        year=2019,
        citation="Vu, Phan, Le & Clink (2024)",
    ),
    DatasetClip(
        key="dakrong-gibbon-1",
        label="gibbon",
        record="12706803",
        archive="TestClipsDiffGibbonSpp(ValidationClipsVietnam).zip",
        member="ValidationClipsVietnam/Gibbon/Gibbon_Group 3_R1_20210702_050102_3457.wav",
        sha256="564a170ba88f9d631f8d3fc7b57ff6b4929f422b00829e43bcca5334cff507a1",
        place="dakrong",
        year=2021,
        citation="Clink et al. (2024)",
    ),
    DatasetClip(
        key="dakrong-gibbon-2",
        label="gibbon",
        record="12706803",
        archive="TestClipsDiffGibbonSpp(ValidationClipsVietnam).zip",
        member="ValidationClipsVietnam/Gibbon/Gibbon_Group 3_R1_20210702_050102_3445.wav",
        sha256="0f9a249e1edebb5f5b526a82aff5844fcce072f79d5f7fad0e52a48c226a234b",
        place="dakrong",
        year=2021,
        citation="Clink et al. (2024)",
    ),
)
BY_KEY = {c.key: c for c in CLIPS}

# (url, first byte, last byte) -> (bytes, total size of the remote file)
Opener = Callable[[str, int, int], tuple[bytes, int]]


def folder() -> Path:
    s = get_settings()
    return s.dataset_audio_dir or s.data_dir / "audio" / "dataset"


def http_range(url: str, start: int, end: int) -> tuple[bytes, int]:
    headers = {"Range": f"bytes={start}-{end}", "User-Agent": "EcoListen-demo"}
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=120) as r:
        if r.status != 206:
            raise OSError("range_requests_not_supported")
        return r.read(), int(r.headers["Content-Range"].rsplit("/", 1)[1])


class RemoteFile(io.RawIOBase):
    """A read-only, seekable view of a remote file; every read is one HTTP range request."""

    def __init__(self, url: str, opener: Opener):
        self.url, self.opener, self.pos = url, opener, 0
        _, self.size = opener(url, 0, 0)

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.pos

    def seek(self, offset: int, whence: int = 0) -> int:
        self.pos = offset if whence == 0 else self.pos + offset if whence == 1 else self.size + offset
        return self.pos

    def readinto(self, b) -> int:
        if self.pos >= self.size or not len(b):
            return 0
        data, _ = self.opener(self.url, self.pos, min(self.pos + len(b), self.size) - 1)
        b[: len(data)] = data
        self.pos += len(data)
        return len(data)


def fetch_all(out: Path, opener: Opener = http_range) -> list[tuple[str, str]]:
    """Download the listed clips into `out`: status per clip is kept, fetched or bad_checksum."""
    out.mkdir(parents=True, exist_ok=True)
    status: dict[str, str] = {}
    todo: dict[str, list[DatasetClip]] = {}
    for c in CLIPS:
        p = out / f"{c.key}.wav"
        if p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest() == c.sha256:
            status[c.key] = "kept"
        else:
            todo.setdefault(c.download, []).append(c)
    for url, wanted in todo.items():
        with zipfile.ZipFile(io.BufferedReader(RemoteFile(url, opener), buffer_size=1 << 18)) as z:
            for c in wanted:
                body = z.read(c.member)
                if hashlib.sha256(body).hexdigest() != c.sha256:
                    status[c.key] = "bad_checksum"
                    continue
                tmp = out / f".{c.key}.part"
                tmp.write_bytes(body)
                tmp.replace(out / f"{c.key}.wav")
                status[c.key] = "fetched"
    return [(c.key, status[c.key]) for c in CLIPS]


def load(key: str) -> np.ndarray | None:
    """The clip as 16 kHz mono with its peak at -3 dBFS, or None when it is missing or altered."""
    import soundfile as sf
    from scipy.signal import resample_poly

    c = BY_KEY.get(key)
    p = folder() / f"{key}.wav"
    if c is None or not p.is_file():
        return None
    body = p.read_bytes()
    if hashlib.sha256(body).hexdigest() != c.sha256:
        return None
    x, sr = sf.read(io.BytesIO(body), dtype="float32", always_2d=True)
    x = x.mean(axis=1)
    if sr != SR:
        g = gcd(sr, SR)
        x = resample_poly(x, SR // g, sr // g).astype(np.float32)
    peak = float(np.abs(x).max())
    return x * (10 ** (PLAYBACK_PEAK_DBFS / 20) / peak) if peak > 0 else x


def source_out(key: str | None) -> dict | None:
    c = BY_KEY.get(key) if key else None
    if c is None:
        return None
    return {
        "key": c.key,
        "place": c.place,
        "year": c.year,
        "citation": c.citation,
        "licence": c.licence,
        "url": c.url,
    }
