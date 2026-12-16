"""Typed configuration loaded from ``config/*.yaml``."""

from __future__ import annotations

from datetime import date
from functools import lru_cache
from pathlib import Path

import yaml
from pydantic import BaseModel, Field, field_validator

from unmapped.paths import CONFIG_DIR

CLUE_TYPES = ("climate", "landcover", "terrain", "lights", "roads", "names", "silhouette")


class DistanceConfig(BaseModel):
    half_km: float = Field(gt=0)
    full_km: float = Field(ge=0)
    power: float = Field(gt=0)


class GameConfig(BaseModel):
    launch_date: date
    rounds: int = Field(ge=1)
    round_multipliers: list[int]
    clue_order: list[str]
    clue_caps: list[int]
    distance: DistanceConfig
    share_url: str

    @field_validator("clue_order")
    @classmethod
    def _known_clues(cls, v: list[str]) -> list[str]:
        unknown = set(v) - set(CLUE_TYPES)
        if unknown:
            raise ValueError(f"unknown clue types: {sorted(unknown)}")
        return v

    def model_post_init(self, __context: object) -> None:
        if len(self.round_multipliers) != self.rounds:
            raise ValueError("round_multipliers must have one entry per round")
        if len(self.clue_caps) != len(self.clue_order):
            raise ValueError("clue_caps must have one entry per clue")
        if any(a < b for a, b in zip(self.clue_caps, self.clue_caps[1:], strict=False)):
            raise ValueError("clue_caps must be non-increasing")

    @property
    def max_total(self) -> int:
        return 100 * sum(self.round_multipliers)


class PoolConfig(BaseModel):
    min_area_km2: float
    max_area_km2: float
    min_population: float
    adm1_fallback: bool
    tiers: int
    exclude_shape_ids: dict[str, str] = Field(default_factory=dict)


class ScheduleConfig(BaseModel):
    days: int
    practice_size: int
    country_gap_days: int
    round_tiers: dict[int, list[int]]


class ClueConfig(BaseModel):
    image_px: int
    webp_quality: int
    max_kb_per_district: int


class PipelineConfig(BaseModel):
    seed: int
    sources: dict[str, str | list[str]]
    pool: PoolConfig
    schedule: ScheduleConfig
    clues: ClueConfig

    def source(self, key: str) -> str:
        v = self.sources[key]
        if not isinstance(v, str):
            raise TypeError(f"source {key} is not a URL")
        return v


def _load_yaml(path: Path) -> dict[str, object]:
    with path.open(encoding="utf-8") as fh:
        data = yaml.safe_load(fh)
    if not isinstance(data, dict):
        raise ValueError(f"{path} must contain a mapping")
    return data


@lru_cache(maxsize=1)
def game_config(path: Path | None = None) -> GameConfig:
    return GameConfig.model_validate(_load_yaml(path or CONFIG_DIR / "game.yaml"))


@lru_cache(maxsize=1)
def pipeline_config(path: Path | None = None) -> PipelineConfig:
    return PipelineConfig.model_validate(_load_yaml(path or CONFIG_DIR / "pipeline.yaml"))
