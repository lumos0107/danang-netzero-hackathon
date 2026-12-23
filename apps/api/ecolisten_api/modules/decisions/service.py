"""Decision support: blocking rules, public formula, uncertainty, template explanation. Advice only.

Scores come from decision_support_demo.csv (team run of 24 Dec 2026): the mean of tree cover,
reserve in commune and cumulative hydropower pressure, with a 5-95 % range over 20,000 random
weight sets. This is an ecological sensitivity formula, not AI output and not a biodiversity score.
"""

import json
from functools import lru_cache

from ...config import get_settings
from ...models import DecisionScore, Project

ADVICE = ("avoid_first", "survey_more", "may_proceed")


@lru_cache
def ruleset(region: str = "da-nang") -> dict:
    path = get_settings().config_dir / "rulesets" / f"{region}-0.1.json"
    return json.loads(path.read_text(encoding="utf-8"))


def level(score: float) -> str:
    rs = ruleset()["levels"]
    if score >= rs["high"]:
        return "high"
    if score >= rs["medium"]:
        return "medium"
    return "low"


def evaluate(p: Project, s: DecisionScore) -> dict:
    rs = ruleset()
    blocking = []
    if s.commune_has_reserve:
        blocking.append("commune_has_reserve")
    if s.onsite_audio_days < rs["min_onsite_audio_days"]:
        blocking.append("no_onsite_audio")
    if "commune_has_reserve" in blocking:
        advice = "avoid_first"
    elif "no_onsite_audio" in blocking:
        advice = "survey_more"
    else:
        advice = "may_proceed"
    missing = ["onsite_audio"] if s.onsite_audio_days == 0 else []
    missing += ["landslide", "river_flow", "resettlement"]
    if p.location_precision != "site":
        missing.append("dam_location")
    return {
        "project_id": p.id,
        "name": p.name,
        "capacity_mw": p.capacity_mw,
        "communes": [c.commune for c in p.communes],
        "advice": advice,
        "blocking_rules": blocking,
        "score": round(s.score_equal, 2),
        "score_range": [round(s.score_min, 2), round(s.score_max, 2)],
        "level": level(s.score_equal),
        "p_top6": s.p_top6,
        "components": {
            "tree_cover_pct": s.tree_cover_pct,
            "commune_has_reserve": s.commune_has_reserve,
            "cumulative_mw": s.cumulative_mw,
        },
        "weights": rs["weights"],
        "avoided_kt_co2": round(s.avoided_kt_co2, 1),
        "avoided_co2_assumption": rs["avoided_co2_assumption"],
        "onsite_audio_days": s.onsite_audio_days,
        "min_onsite_audio_days": rs["min_onsite_audio_days"],
        "missing": missing,
        "ruleset_version": rs["version"],
        "data_snapshot": rs["data_snapshot"],
        "is_demo": True,
    }
