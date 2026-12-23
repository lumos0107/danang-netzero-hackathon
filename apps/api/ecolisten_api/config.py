"""Settings from the environment, plus region configuration from configs/regions/*.json."""

import json
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra="ignore")

    database_url: str = "sqlite+pysqlite:///:memory:"
    config_dir: Path = Path(__file__).resolve().parents[3] / "configs"
    data_dir: Path = Path(__file__).resolve().parents[3] / "data"
    models_dir: Path = Path(__file__).resolve().parents[3] / "models"
    vietmap_api_key: str = ""
    vietmap_style_url: str = "https://maps.vietmap.vn/maps/styles/tm/style.json?apikey={key}"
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
