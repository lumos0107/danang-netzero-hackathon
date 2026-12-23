"""The only path from internal data to the public: coarser coordinates, time delay, no recorder ids."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...config import region_config
from ...models import Event, Station, aware

PROTECTED_LABELS = {"gibbon"}  # species whose exact location must never be public


def generalise(lon: float, lat: float, grid_deg: float = 0.1) -> tuple[float, float]:
    """Round to the public grid (0.1 degree, about 10 km): GBIF guidance for highly sensitive species."""
    step = round(1 / grid_deg)
    return round(round(lon * step) / step, 6), round(round(lat * step) / step, 6)


def public_alerts(db: Session, region: str, now: datetime | None = None) -> list[dict]:
    """Confirmed alerts only, after the delay, on the grid. Recorder ids and exact points never leave."""
    now = now or datetime.now(UTC)
    cfg = region_config(region)["public"]
    q = select(Event).where(Event.region == region, Event.public_after.is_not(None))
    out = []
    for ev in db.scalars(q):
        if ev.status == "false_alarm" or aware(ev.public_after) > now:
            continue
        st = db.get(Station, ev.station_id)
        lon, lat = generalise(st.lon, st.lat, cfg["grid_deg"])
        out.append(
            {
                "code": ev.code,
                "label": ev.label,
                "date": aware(ev.start).date().isoformat(),
                "cell": {"lon": lon, "lat": lat, "size_deg": cfg["grid_deg"]},
                "protected": ev.label in PROTECTED_LABELS,
                "is_demo": ev.is_demo,
            }
        )
    return out


def pending_public(db: Session, region: str, now: datetime | None = None) -> int:
    now = now or datetime.now(UTC)
    q = select(Event).where(
        Event.region == region, Event.public_after.is_not(None), Event.status != "false_alarm"
    )
    return sum(1 for ev in db.scalars(q) if aware(ev.public_after) > now)
