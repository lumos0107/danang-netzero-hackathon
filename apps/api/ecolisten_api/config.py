"""Settings from the environment, plus region configuration from configs/regions/*.json."""

import json
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def default_dir(name: str, start: Path | None = None) -> Path:
    """Folder `name` at the repo root in a checkout, else /srv/<name> (mounted there in the image)."""
    here = start if start is not None else Path(__file__).resolve()
    for parent in here.parents:
        if (parent / name).is_dir():
            return parent / name
    return Path("/srv") / name


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra="ignore")

    database_url: str = "sqlite+pysqlite:///:memory:"
    config_dir: Path = Field(default_factory=lambda: default_dir("configs"))
    data_dir: Path = Field(default_factory=lambda: default_dir("data"))
    models_dir: Path = Field(default_factory=lambda: default_dir("models"))
    # real recordings for the sample events (P0-30); default <data_dir>/audio/dataset, never in git
    dataset_audio_dir: Path | None = None
    vietmap_api_key: str = ""
    # raster style (PNG @2x tiles): Vietmap's vector tiles are encoded for its own SDK and MapLibre
    # draws only their background (P0-42)
    vietmap_style_url: str = "https://maps.vietmap.vn/maps/styles/tm/tiles.json?apikey={key}"
    # open-source base map used until a Vietmap key is set (OpenFreeMap, OpenStreetMap data, no key)
    open_basemap_style_url: str = "https://tiles.openfreemap.org/styles/positron"
    default_region: str = "da-nang"


@lru_cache
def get_settings() -> Settings:
    return Settings()


@lru_cache
def region_config(region: str) -> dict:
    path = get_settings().config_dir / "regions" / f"{region}.json"
    if not path.is_file():
        raise KeyError(region)
    return json.loads(path.read_text(encoding="utf-8"))
