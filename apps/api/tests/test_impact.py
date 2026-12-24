"""P0-65: net-zero impact of approved operational actions, per region, with honest quality labels."""

from datetime import UTC, datetime, timedelta

import pytest
from conftest import as_

from ecolisten_api.config import region_config
from ecolisten_api.models import ImpactAction, Station
from ecolisten_api.modules.corp.impact import PERIOD_DAYS, labels, weakest

URL = "/api/corp/sample-energy/{region}/{project}/impact"
HOURS = PERIOD_DAYS * 24


def get(client, region="all", project="all", persona="minh-tran"):
    as_(client, persona)
    return client.get(URL.format(region=region, project=project))


def add_action(db, code, project, region, **kw):
    now = datetime.now(UTC)
    row = {
        "equipment": "air_compressor",
        "trigger": "quiet_hours",
        "action": "switch_off",
        "heard_at": now - timedelta(days=1),
        "approved_by": "jiwoo-kim",
        "approved_at": now - timedelta(days=1),
        "runtime_avoided_min": 60.0,
        "baseline_wh": 10_000.0,
        "after_wh": 2_000.0,
        "log_quality": "simulated",
        "meter_quality": "simulated",
    } | kw
    db.add(ImpactAction(code=code, project_id=project, region=region, **row))
    db.commit()


def test_both_regions_name_their_own_grid_factor_with_a_source():
    vn = region_config("da-nang")["grid_emission_factor"]
    kr = region_config("jeju")["grid_emission_factor"]
    assert (vn["kg_co2_per_kwh"], vn["year"], vn["document"]) == (0.6187, 2024, "11232/BNNMT-BĐKH")
    assert (kr["kg_co2_per_kwh"], kr["year"], kr["grid"]) == (0.4173, 2023, "korea_national")
    for f in (vn, kr):
        assert f["url"].startswith("https://") and f["issued"]
    for r in ("da-nang", "jeju"):
        assert region_config(r)["monitoring"]["station_w"] > 0


def test_net_saving_is_baseline_minus_after_minus_monitoring(client, db):
    out = get(client, "da-nang", "a-vuong-5").json()
    rows = [
        a
        for a in db.query(ImpactAction).filter_by(project_id="a-vuong-5")
        if a.approved_by and a.baseline_wh is not None and a.after_wh is not None
    ]
    assert len(rows) >= 3
    baseline = sum(a.baseline_wh for a in rows)
    after = sum(a.after_wh for a in rows)
    cfg = region_config("da-nang")["monitoring"]
    stations = db.query(Station).filter_by(project_id="a-vuong-5").count()
    monitoring = stations * cfg["station_w"] * HOURS + cfg["server_share_w"] * HOURS

    [dn] = out["regions"]
    assert dn["code"] == "da-nang"
    assert dn["baseline_wh"] == pytest.approx(baseline)
    assert dn["after_wh"] == pytest.approx(after)
    assert dn["monitoring_wh"] == pytest.approx(monitoring)
    assert dn["net_wh"] == pytest.approx(baseline - after - monitoring)
    # Wh x kg/kWh = g
    assert dn["co2_g"] == pytest.approx((baseline - after - monitoring) * 0.6187)

    k = out["kpis"]
    assert k["electricity_saved_wh"]["value"] == pytest.approx(baseline - after)
    assert k["monitoring_wh"]["value"] == pytest.approx(monitoring)
    assert k["net_saved_wh"]["value"] == pytest.approx(baseline - after - monitoring)
    assert k["avoided_co2_g"]["value"] == pytest.approx(dn["co2_g"])


def test_each_region_uses_its_own_factor_and_the_total_adds_them(client, db):
    add_action(db, "OP-T01", "site-j1", "jeju")
    out = get(client).json()
    by = {r["code"]: r for r in out["regions"]}
    assert set(by) == {"da-nang", "jeju"}
    j = by["jeju"]
    # one hydrophone plus the server share for one monitored project, over 30 days
    assert j["monitoring_wh"] == pytest.approx(4.0 * HOURS + 5.0 * HOURS)
    assert j["net_wh"] == pytest.approx(8_000 - j["monitoring_wh"])
    assert j["co2_g"] == pytest.approx(j["net_wh"] * 0.4173)
    assert j["factor"]["kg_co2_per_kwh"] == 0.4173 and by["da-nang"]["factor"]["kg_co2_per_kwh"] == 0.6187
    assert out["kpis"]["avoided_co2_g"]["value"] == pytest.approx(j["co2_g"] + by["da-nang"]["co2_g"])


def test_monitoring_without_a_verified_saving_is_a_net_loss(client):
    j = get(client, "jeju", "site-j1").json()
    assert j["kpis"]["electricity_saved_wh"]["value"] == 0
    assert j["kpis"]["net_saved_wh"]["value"] < 0
    assert j["kpis"]["avoided_co2_g"]["value"] < 0


def test_only_approved_actions_count_and_only_metered_ones_save(client, db):
    add_action(db, "OP-T02", "site-j1", "jeju", approved_by=None, approved_at=None)
    add_action(db, "OP-T03", "site-j1", "jeju", baseline_wh=None, after_wh=None, runtime_avoided_min=30.0)
    out = get(client, "jeju", "site-j1").json()
    assert out["kpis"]["runtime_avoided_min"]["value"] == 30.0  # T03 approved, T02 not
    assert out["kpis"]["electricity_saved_wh"]["value"] == 0  # T03 has no meter reading yet
    assert out["flow"]["waiting_approval"] == 1
    assert out["flow"]["approved"] == 1 and out["flow"]["verified"] == 0
    state = {a["code"]: a["state"] for a in out["actions"]}
    assert state == {"OP-T02": "waiting_approval", "OP-T03": "waiting_meter"}


def test_a_conflict_counts_as_resolved_only_when_a_person_confirms_it(client, db):
    now = datetime.now(UTC)
    add_action(db, "OP-T04", "site-j1", "jeju", conflict=True, resolved_by="ha-le", resolved_at=now)
    add_action(db, "OP-T05", "site-j1", "jeju", conflict=True)
    add_action(db, "OP-T06", "site-j1", "jeju", conflict=False)
    out = get(client, "jeju", "site-j1").json()
    c = out["kpis"]["conflicts_resolved"]
    assert (c["value"], c["waiting"]) == (1, 1)
    conflict = {a["code"]: (a["conflict"], a["resolved_by"]) for a in out["actions"]}
    assert conflict["OP-T04"] == ("resolved", "Ha Le")
    assert conflict["OP-T05"] == ("waiting", None)
    assert conflict["OP-T06"] == ("none", None)


def test_actions_older_than_the_period_are_left_out(client, db):
    old = datetime.now(UTC) - timedelta(days=PERIOD_DAYS + 2)
    add_action(db, "OP-T07", "site-j1", "jeju", heard_at=old, approved_at=old)
    out = get(client, "jeju", "site-j1").json()
    assert "OP-T07" not in {a["code"] for a in out["actions"]}
    assert out["period"]["days"] == PERIOD_DAYS


def test_weakest_quality_wins_and_co2_is_never_measured():
    assert weakest(["measured", "simulated", "estimated"]) == "simulated"
    assert weakest(["measured", None]) == "measured"
    assert weakest([]) is None
    field = labels(log=["measured"], meter=["measured"], monitoring=["estimated"], confirm=["measured"])
    assert field == {
        "runtime_avoided_min": "measured",
        "electricity_saved_wh": "measured",
        "monitoring_wh": "estimated",
        "net_saved_wh": "estimated",
        "avoided_co2_g": "estimated",  # a grid factor makes it an estimate even on metered data
        "conflicts_resolved": "measured",
    }
    metered = labels(log=["measured"], meter=["measured"], monitoring=["measured"], confirm=[])
    assert metered["net_saved_wh"] == "measured" and metered["avoided_co2_g"] == "estimated"
    assert metered["conflicts_resolved"] is None
    assert labels(log=[], meter=[], monitoring=["simulated"], confirm=[])["avoided_co2_g"] == "simulated"


def test_sample_data_is_labelled_simulated_on_every_kpi(client):
    k = get(client).json()["kpis"]
    assert set(k) == {
        "runtime_avoided_min",
        "electricity_saved_wh",
        "monitoring_wh",
        "net_saved_wh",
        "avoided_co2_g",
        "conflicts_resolved",
    }
    for name, kpi in k.items():
        assert kpi["quality"] == "simulated", name
        assert kpi["source"] and kpi["unit"]


def test_flow_follows_listen_identify_recommend_measure(client):
    f = get(client, "da-nang", "a-vuong-5").json()["flow"]
    assert f["stations"] == 3 and f["station_hours"] == 3 * HOURS
    assert f["detector"] == "loudness_threshold"  # no AI model yet
    assert f["equipment"] >= f["conflicts"] >= 1
    assert f["approved"] + f["waiting_approval"] == f["equipment"]
    assert f["verified"] <= f["approved"]


def test_scope_is_checked_and_recorder_points_stay_hidden(client):
    assert get(client, "da-nang", "dak-mi-6").status_code == 403
    as_(client, "minh-tran")
    assert client.get("/api/corp/sample-forest/all/all/impact").status_code == 403
    assert get(client, persona=None).status_code in (401, 403)
    body = get(client).text
    assert '"lon"' not in body and '"lat"' not in body
