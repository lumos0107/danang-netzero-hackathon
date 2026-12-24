"""Fetch the real recordings played behind the sample events (P0-30); they never go into git.

    wsl docker compose run --rm api python -m ecolisten_api.fetch_clips
    wsl docker compose run --rm api python -m ecolisten_api.seed --reset

Only the three listed WAV files are downloaded from Zenodo (about 1 MB), each checked by SHA-256.
Credit when shown or played (CC BY 4.0):
  Vu, Phan, Le & Clink (2024), https://doi.org/10.5281/zenodo.13893977 (gunshot, Chư Mom Ray)
  Clink et al. (2024), https://doi.org/10.5281/zenodo.12706803 (gibbons, Đakrông)
"""

import argparse
import sys
from pathlib import Path

from .modules.events import dataset


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=None, help="folder for the WAV files")
    out = ap.parse_args().out or dataset.folder()
    results = dataset.fetch_all(out)
    for key, status in results:
        c = dataset.BY_KEY[key]
        print(f"{status:12} {key:22} {c.citation}, {c.licence}, {c.url}")
    print(f"folder: {out}")
    return 0 if all(s != "bad_checksum" for _, s in results) else 1


if __name__ == "__main__":
    sys.exit(main())
