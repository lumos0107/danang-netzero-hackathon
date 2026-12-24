"""Net-zero impact (P0-65): what approved operational actions saved, net of EcoListen's own power.

    E_net = E_baseline - E_after - E_monitoring          per region, over the last 30 days
    CO2_avoided = E_net (kWh) x EF_grid of that region    (Wh x kg/kWh = g)

E_baseline and E_after are meter readings for the same window before and after each approved action.
E_monitoring is the power EcoListen adds that neither reading includes: every recorder of the projects in
scope at an assumed average draw, plus the server's share per monitored project, for the whole period.

Every figure carries the weakest quality of its inputs (measured > estimated > simulated). CO2 is at best
estimated, because a grid factor is an average. The count of resolved conflicts is people's confirmations,
never a biodiversity score.
"""

from collections.abc import Iterable
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...config import region_config
from ...models import Event, ImpactAction, Person, Project, Station, aware

PERIOD_DAYS = 30
QUALITY = ("simulated", "estimated", "measured")  # weakest first
WILDLIFE = {"gibbon", "dolphin", "langur", "hornbill"}


def weakest(qualities: Iterable[str | None]) -> str | None:
    """The least trusted of the inputs; None when there is no input at all."""
    qs = [q for q in qualities if q]
    return min(qs, key=QUALITY.index) if qs else None


def labels(*, log: list[str], meter: list[str], monitoring: list[str], confirm: list[str]) -> dict:
    saved = weakest(meter)
    mon = weakest(monitoring)
    net = weakest([saved, mon])
    return {
        "runtime_avoided_min": weakest(log),
        "electricity_saved_wh": saved,
        "monitoring_wh": mon,
        "net_saved_wh": net,
        "avoided_co2_g": weakest([net, "estimated"]) if net else None,
        "conflicts_resolved": weakest(confirm),
    }


def _name(db: Session, person_id: str | None) -> str | None:
    p = db.get(Person, person_id) if person_id else None
    return p.name if p else None


def _state(a: ImpactAction) -> str:
    if not a.approved_by:
        return "waiting_approval"
    if a.baseline_wh is None or a.after_wh is None:
        return "waiting_meter"
    return "verified"


def _conflict(a: ImpactAction) -> str:
    if not a.conflict:
        return "none"
    return "resolved" if a.resolved_by else "waiting"


def impact(db: Session, projects: list[Project], now: datetime | None = None) -> dict:
    now = now or datetime.now(UTC)
    start = now - timedelta(days=PERIOD_DAYS)
    hours = PERIOD_DAYS * 24
    pids = [p.id for p in projects]
    names = {p.id: p.name for p in projects}

    actions = [
        a
        for a in db.scalars(
            select(ImpactAction)
            .where(ImpactAction.project_id.in_(pids))
            .order_by(ImpactAction.heard_at.desc())
        )
        if aware(a.heard_at) >= start
    ]
    stations = list(db.scalars(select(Station).where(Station.project_id.in_(pids))))
    events = [
        e for e in db.scalars(select(Event).where(Event.project_id.in_(pids))) if aware(e.start) >= start
    ]
    approved = [a for a in actions if a.approved_by]
    verified = [a for a in approved if _state(a) == "verified"]

    regions = []
    for code in sorted({p.region for p in projects}):
        st = [s for s in stations if s.region == code]
        acts = [a for a in verified if a.region == code]
        if not st and not [a for a in actions if a.region == code]:
            continue
        cfg = region_config(code)
        mon = cfg["monitoring"]
        factor = {k: v for k, v in cfg["grid_emission_factor"].items() if not k.startswith("_")}
        monitored = {s.project_id for s in st}
        baseline = sum(a.baseline_wh for a in acts)
        after = sum(a.after_wh for a in acts)
        monitoring = len(st) * mon["station_w"] * hours + len(monitored) * mon["server_share_w"] * hours
        net = baseline - after - monitoring
        regions.append(
            {
                "code": code,
                "baseline_wh": baseline,
                "after_wh": after,
                "saved_wh": baseline - after,
                "monitoring_wh": monitoring,
                "monitoring": {
                    "stations": len(st),
                    "station_w": mon["station_w"],
                    "projects": len(monitored),
                    "server_share_w": mon["server_share_w"],
                    "hours": hours,
                },
                "net_wh": net,
                "co2_g": net * factor["kg_co2_per_kwh"],
                "factor": factor,
            }
        )

    q = labels(
        log=[a.log_quality for a in approved],
        meter=[a.meter_quality for a in verified],
        # a sample recorder makes its power figure simulated; a real one at an assumed draw, estimated
        monitoring=["simulated" if s.is_sample else "estimated" for s in stations],
        confirm=["simulated" if a.is_sample else "measured" for a in actions if a.conflict and a.resolved_by],
    )

    def kpi(key: str, value: float, unit: str, source: str, **extra) -> dict:
        return {"value": value, "unit": unit, "quality": q[key], "source": source} | extra

    factor_of = {r["code"]: r["factor"]["kg_co2_per_kwh"] for r in regions}
    return {
        "period": {"start": start.isoformat(), "end": now.isoformat(), "days": PERIOD_DAYS},
        "kpis": {
            "runtime_avoided_min": kpi(
                "runtime_avoided_min",
                sum(a.runtime_avoided_min or 0 for a in approved),
                "min",
                "operation_log",
            ),
            "electricity_saved_wh": kpi(
                "electricity_saved_wh", sum(r["saved_wh"] for r in regions), "Wh", "meter"
            ),
            "monitoring_wh": kpi(
                "monitoring_wh", sum(r["monitoring_wh"] for r in regions), "Wh", "system_power"
            ),
            "net_saved_wh": kpi("net_saved_wh", sum(r["net_wh"] for r in regions), "Wh", "net_difference"),
            "avoided_co2_g": kpi(
                "avoided_co2_g", sum(r["co2_g"] for r in regions), "g CO2", "emission_factor"
            ),
            "conflicts_resolved": kpi(
                "conflicts_resolved",
                sum(1 for a in actions if _conflict(a) == "resolved"),
                "events",
                "person_in_charge",
                waiting=sum(1 for a in actions if _conflict(a) == "waiting"),
            ),
        },
        "regions": regions,
        "flow": {
            "stations": len(stations),
            "station_hours": len(stations) * hours,
            "detector": "loudness_threshold",  # the ONNX models are not available yet
            "detections": len(events),
            "wildlife": sum(1 for e in events if e.label in WILDLIFE),
            "equipment": len(actions),
            "conflicts": sum(1 for a in actions if a.conflict),
            "approved": len(approved),
            "waiting_approval": len(actions) - len(approved),
            "verified": len(verified),
        },
        "actions": [
            {
                "code": a.code,
                "project_id": a.project_id,
                "project_name": names[a.project_id],
                "region": a.region,
                "station_id": a.station_id,
                "event_code": a.event_code,
                "equipment": a.equipment,
                "trigger": a.trigger,
                "action": a.action,
                "heard_at": aware(a.heard_at).isoformat(),
                "approved_by": _name(db, a.approved_by),
                "approved_at": aware(a.approved_at).isoformat() if a.approved_at else None,
                "runtime_avoided_min": a.runtime_avoided_min,
                "baseline_wh": a.baseline_wh,
                "after_wh": a.after_wh,
                "saved_wh": a.baseline_wh - a.after_wh if _state(a) == "verified" else None,
                # gross, before EcoListen's own power is taken off (that is per region, above)
                "co2_g": (a.baseline_wh - a.after_wh) * factor_of[a.region]
                if _state(a) == "verified"
                else None,
                "state": _state(a),
                "conflict": _conflict(a),
                "resolved_by": _name(db, a.resolved_by),
                "log_quality": a.log_quality,
                "meter_quality": a.meter_quality,
                "is_sample": a.is_sample,
            }
            for a in actions
        ],
    }
