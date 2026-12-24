"""Load reference data (real) and sample data (invented, labelled) into the database.

    python -m ecolisten_api.seed --reset

Real: communes, tree cover, reserves, 13 candidates (plan 417/KH-UBND), 22 operating and 7 under
construction small hydropower plants, decision scores, plant locations with precision and source.
Sample: companies, people, recorders, detections, community reports, documents, commitments.
"""

import argparse
import csv
import re
import unicodedata
from datetime import UTC, date, datetime, time, timedelta, timezone

from sqlalchemy.orm import Session

from .config import get_settings
from .core import audit
from .db import Base, SessionLocal, engine
from .models import (
    Campaign,
    Commitment,
    Commune,
    DecisionScore,
    Document,
    ImpactAction,
    Membership,
    Organisation,
    Participation,
    Person,
    Project,
    ProjectCommune,
    ProjectRole,
    Region,
    Report,
    ReportMessage,
    Station,
)
from .modules.events import clips, dataset
from .modules.events import service as events

PLAN_417 = "https://cttdt.danangportal.gov.vn/documents/37638/164901/417.KH.UBND.18.08.2026.signed.signed.pdf#page=15"
TEAM_DATA = "danang-netzero-hackathon / danang-forest-acoustics (research/data, 23 Dec 2026)"

# Fixed keys for the sample reports, so the check page can offer EL-026-H7QK and EL-019-W3CX.
# Reports sent through the form get a random key (models.new_report_key).
SAMPLE_REPORT_KEYS = {
    "EL-019": "W3CX",
    "EL-024": "P9DK",
    "EL-025": "T6NB",
    "EL-026": "H7QK",
    "EL-027": "R4MZ",
    "EL-028": "Y8FJ",
}

# Display names with Vietnamese diacritics for the existing-plant table (source uses ASCII)
VI_NAMES = {
    "Song Bung 6": "Sông Bung 6",
    "Song Cung": "Sông Cùng",
    "Dai Dong": "Đại Đồng",
    "Khe Dien": "Khe Diên",
    "Za Hung": "Za Hưng",
    "Tra Linh 3": "Trà Linh 3",
    "An Diem II": "An Điềm II",
    "Ta Vi": "Tà Vi",
    "Dak Mi 4C": "Đăk Mi 4C",
    "Dak Sa": "Đăk Sa",
    "A Vuong 3": "A Vương 3",
    "Dak Pring": "Đắk Pring",
    "Nuoc Bieu": "Nước Biêu",
    "Tam Phuc": "Tam Phúc",
    "Dak Di 1": "Đăk Di 1",
    "Dak Di 2": "Đăk Di 2",
    "Tra Linh 2": "Trà Linh 2",
    "Nuoc Buou": "Nước Bươu",
    "Duy Son": "Duy Sơn",
    "Tra My": "Trà My",
    "An Diem": "An Điềm",
    "Phu Ninh": "Phú Ninh",
    "Tr'Hy": "Tr'Hy",
    "Nuoc Che": "Nước Chè",
    "A Vuong 5": "A Vương 5",
    "Tra Linh 1": "Trà Linh 1",
    "Tra Leng 2": "Trà Leng 2",
    "Song Bung 3A": "Sông Bung 3A",
    "Tak Le": "Tắk Lê",
}


def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s.replace("Đ", "D").replace("đ", "d"))
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if unicodedata.category(c) != "Mn").lower())


def slug(s: str) -> str:
    s = unicodedata.normalize("NFD", s.replace("Đ", "D").replace("đ", "d"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def read(name: str) -> list[dict]:
    path = get_settings().data_dir / "reference" / name
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def d(s: str) -> date:
    return date.fromisoformat(s)


def seed_reference(db: Session) -> dict[str, str]:
    db.add_all(
        [
            Region(code="da-nang", name="Da Nang", is_sample=False),
            Region(code="jeju", name="Jeju", is_sample=True),
        ]
    )
    db.flush()  # regions before communes and projects (foreign keys)
    reserves = {}
    for r in read("protected_area_communes.csv"):
        reserves.setdefault(norm(r["current_commune"]), r["protected_area"])
    cum = {r["adm2_pcode"]: r for r in read("commune_cumulative_hydro.csv")}
    name_to_pcode = {}
    for r in read("commune_tree_cover.csv"):
        c = cum.get(r["adm2_pcode"], {})
        db.add(
            Commune(
                pcode=r["adm2_pcode"],
                region="da-nang",
                name=r["adm2_name"],
                area_km2=float(r["area_km2"]),
                tree_cover_pct=float(r["tree_cover_pct"]),
                lon=float(r["lon"]),
                lat=float(r["lat"]),
                reserve=reserves.get(norm(r["adm2_name"])),
                mw_operating=float(c.get("MW_operating") or 0),
                mw_under_construction=float(c.get("MW_under_construction") or 0),
                mw_candidate=float(c.get("MW_candidate") or 0),
            )
        )
        name_to_pcode[norm(r["adm2_name"])] = r["adm2_pcode"]
    name_to_pcode[norm("A Vương")] = name_to_pcode.get(norm("Avương"), "VNM.016.061")
    db.flush()
    centroid = {p: (c.lon, c.lat) for p, c in ((c.pcode, c) for c in db.query(Commune))}
    located = {r["project_name"]: r for r in read("plant_locations.csv")}

    def place(name: str, pcodes: list[str]) -> tuple[float, float, str, str]:
        if name in located:
            r = located[name]
            return float(r["lon"]), float(r["lat"]), r["precision"], r["source"]
        lon, lat = centroid[pcodes[0]]
        return (
            lon,
            lat,
            "commune",
            "Commune centre (HDX COD-AB / ESA WorldCover analysis); plant site not published",
        )

    # 13 candidates from plan 417/KH-UBND
    cand_communes: dict[str, list[str]] = {}
    for r in read("hydropower_candidate_communes.csv"):
        cand_communes.setdefault(r["project_name"], []).append(r["HDX_adm2_pcode"])
    for r in read("hydropower_candidates.csv"):
        name, pcodes = r["project_name"], cand_communes[r["project_name"]]
        lon, lat, prec, src = place(name, pcodes)
        p = Project(
            id=slug(name),
            region="da-nang",
            name=name,
            kind="hydropower",
            stage="candidate",
            capacity_mw=float(r["planned_MW"]),
            lon=lon,
            lat=lat,
            location_precision=prec,
            location_source=src,
            data_source=f"Plan 417/KH-UBND annex II ({PLAN_417})",
            is_sample=False,
        )
        p.communes = [ProjectCommune(commune=c) for c in pcodes]
        db.add(p)

    # 22 operating + 7 under construction
    for r in read("hydropower_existing_small.csv"):
        pcodes = [name_to_pcode[norm(n.strip())] for n in r["communes"].split(";")]
        name = VI_NAMES.get(r["project_name"], r["project_name"])
        lon, lat, prec, src = place(r["project_name"], pcodes)
        stage = "operating" if r["status"] == "operating" else "building"
        pid = slug(name)
        p = Project(
            id=pid,
            region="da-nang",
            name=name,
            kind="hydropower",
            stage=stage,
            capacity_mw=float(r["capacity_MW"]),
            generation_gwh=float(r["generation_GWh"] or 0) or None,
            commissioned=r["commissioned"] or None,
            lon=lon,
            lat=lat,
            location_precision=prec,
            location_source=src,
            data_source=TEAM_DATA,
            is_sample=False,
        )
        p.communes = [ProjectCommune(commune=c) for c in dict.fromkeys(pcodes)]
        db.add(p)
    db.flush()

    # decision scores (team run, 24 Dec 2026)
    for r in read("decision_support_demo.csv"):
        db.add(
            DecisionScore(
                project_id=slug(r["project"]),
                tree_cover_pct=float(r["tree"]),
                commune_has_reserve=r["reserve"] == "1",
                cumulative_mw=float(r["cumMW"]),
                score_equal=float(r["equal"]),
                score_min=float(r["smin"]),
                score_max=float(r["smax"]),
                p_top6=float(r["p_top6"]),
                p_low5=float(r["p_low5"]),
                avoided_kt_co2=float(r["ktCO2"]),
                onsite_audio_days=0,
            )
        )
    return name_to_pcode


def seed_sample(db: Session) -> None:
    today = date.today()
    now = datetime.now(UTC)

    # --- the sample Jeju project (the Jeju research has no project list) ---
    db.add(
        Project(
            id="site-j1",
            region="jeju",
            name="Site J1 offshore wind",
            kind="wind",
            stage="building",
            capacity_mw=100,
            lon=126.18,
            lat=33.20,
            location_precision="estimated",
            location_source="Invented sample project off Daejeong",
            data_source="Sample data",
            is_sample=True,
            progress_pct=35,
            expected_finish="Q2 2028",
        )
    )

    # --- project details for the sample portfolio (real plants, invented owners) ---
    def upd(pid: str, **kw):
        p = db.get(Project, pid)
        for k, v in kw.items():
            setattr(p, k, v)

    upd(
        "a-vuong-5",
        progress_pct=62,
        expected_finish="Q4 2027",
        work_hours="07:00-17:00",
        quiet_hours="05:00-07:00",
        comments_close=today + timedelta(days=11),
    )
    upd("nuoc-buou", work_hours="00:00-24:00")
    upd("nuoc-bieu-1", stage="on_hold")
    upd("song-tranh-5", stage="planned", comments_close=today + timedelta(days=9))

    # --- organisations (all invented) ---
    orgs = [
        Organisation(id="sample-group", name="Sample Group", kind="group"),
        Organisation(id="sample-energy", name="Sample Energy Co.", kind="company", parent_id="sample-group"),
        Organisation(
            id="sample-mountain", name="Sample Mountain Power", kind="company", parent_id="sample-group"
        ),
        Organisation(id="sample-build", name="Sample Build Co.", kind="company"),
        Organisation(id="sample-forest", name="Sample Forest Advisors", kind="company", verified=False),
        Organisation(id="ranger-team-3", name="Ranger team 3", kind="ranger"),
        Organisation(id="da-nang-moderation", name="Da Nang moderation team", kind="moderation"),
    ]
    db.add_all(orgs)
    db.flush()
    start = d("2025-01-01")
    parts = [
        ("sample-energy", "a-vuong-5", "owner", None),
        ("sample-energy", "nuoc-buou", "owner", None),
        ("sample-energy", "nuoc-bieu-1", "owner", None),
        ("sample-energy", "song-tranh-5", "owner", None),
        ("sample-energy", "site-j1", "owner", None),
        (
            "sample-energy",
            "tra-linh-3",
            "owner",
            d("2025-06-30"),
        ),  # left the project: access ends, history stays
        ("sample-mountain", "dak-mi-6", "owner", None),
        ("sample-mountain", "cha-val", "owner", None),
        ("sample-build", "a-vuong-5", "contractor", d("2027-12-31")),
        ("sample-forest", "a-vuong-5", "consultant", None),
        ("sample-forest", "song-tranh-5", "consultant", None),
        ("sample-forest", "dak-mi-6", "consultant", None),
    ]
    for org, pid, role, end in parts:
        db.add(Participation(org_id=org, project_id=pid, role=role, start=start, end=end))

    people = [
        Person(id="minh-tran", name="Minh Tran", initials="MT", site="corp", role="owner"),
        Person(id="lan-nguyen", name="Lan Nguyen", initials="LN", site="corp", role="contractor"),
        Person(id="huy-pham", name="Huy Pham", initials="HP", site="corp", role="consultant"),
        Person(id="jiwoo-kim", name="Jiwoo Kim", initials="JK", site="corp", role="site_manager"),
        Person(id="ha-le", name="Ha Le", initials="HA", site="admin", role="moderator", region="da-nang"),
        Person(id="quang-vo", name="Quang Vo", initials="QV", site="admin", role="administrator"),
        Person(id="tuan-ho", name="Tuan Ho", initials="TH", site="admin", role="ranger", region="da-nang"),
    ]
    db.add_all(people)
    db.flush()
    for pid, org, role in [
        ("minh-tran", "sample-energy", "owner"),
        ("lan-nguyen", "sample-build", "member"),
        ("huy-pham", "sample-forest", "member"),
        ("jiwoo-kim", "sample-energy", "member"),
        ("ha-le", "da-nang-moderation", "member"),
        ("tuan-ho", "ranger-team-3", "member"),
    ]:
        db.add(Membership(person_id=pid, org_id=org, role=role, start=start))
    for person, pid, role in [
        ("minh-tran", "a-vuong-5", "owner"),
        ("minh-tran", "nuoc-buou", "owner"),
        ("minh-tran", "song-tranh-5", "owner"),
        ("minh-tran", "site-j1", "owner"),
        ("lan-nguyen", "a-vuong-5", "contractor"),
        ("huy-pham", "a-vuong-5", "consultant"),
        ("huy-pham", "song-tranh-5", "consultant"),
        ("huy-pham", "dak-mi-6", "consultant"),
        ("jiwoo-kim", "a-vuong-5", "view_only"),
        ("jiwoo-kim", "site-j1", "site_manager"),
    ]:
        db.add(ProjectRole(person_id=person, project_id=pid, role=role))

    # --- recorders: exact points stay internal ---
    def near(pid: str, dlon: float, dlat: float) -> tuple[float, float]:
        p = db.get(Project, pid)
        return round(p.lon + dlon, 5), round(p.lat + dlat, 5)

    stations = [
        (
            "MIC-LAPTOP",
            "da-nang",
            "a-vuong-5",
            "laptop",
            (0.004, 0.003),
            100,
            True,
            "loudness_threshold",
            False,
        ),
        ("B-02", "da-nang", "a-vuong-5", "forest_edge", (0.012, 0.008), 74, True, "loudness_threshold", True),
        (
            "B-04",
            "da-nang",
            "a-vuong-5",
            "stream_bank",
            (-0.01, -0.006),
            0,
            False,
            "loudness_threshold",
            True,
        ),
        ("D-01", "da-nang", "nuoc-bieu-1", "ridge", (0.015, 0.02), 18, True, "loudness_threshold", True),
        (
            "A-01",
            "da-nang",
            "nuoc-buou",
            "stream_bank",
            (0.006, -0.004),
            88,
            True,
            "loudness_threshold",
            True,
        ),
        ("J-02", "jeju", "site-j1", "underwater", (0.01, 0.0), 91, True, "dolphin_resnet18", True),
    ]
    for sid, region, pid, place, (dx, dy), batt, online, model, sample in stations:
        lon, lat = near(pid, dx, dy)
        db.add(
            Station(
                id=sid,
                region=region,
                project_id=pid,
                place=place,
                lon=lon,
                lat=lat,
                battery_pct=batt,
                online=online,
                model=model,
                is_sample=sample,
                last_upload=now - (timedelta(hours=3) if not online else timedelta(minutes=2)),
            )
        )
    db.flush()

    # --- simulated detections, each with a synthesised 12 s sound (flagged synthetic) ---
    def sim(station, pid, label, minutes_ago, score, region="da-nang", real=None):
        t = now - timedelta(minutes=minutes_ago)
        ev = events.create_detected(
            db,
            region=region,
            station_id=station,
            project_id=pid,
            label=label,
            detector="simulated_sample",
            score=score,
            confidence=score,
            noise_db=-48.0,
            peak_dbfs=-14.0,
            start=t,
            end=t + timedelta(seconds=12),
            source="sample",
        )
        # a real recording from an open dataset once fetched (python -m ecolisten_api.fetch_clips)
        recording = dataset.load(real) if real else None
        if recording is not None:
            clips.keep(db, ev, recording, source=real)
        else:
            clips.keep(db, ev, clips.synthesise(label, 12, seed=minutes_ago), synthetic=True)
        return ev

    mod = db.get(Person, "ha-le")
    ranger = db.get(Person, "tuan-ho")
    g1 = sim(
        "D-01", "nuoc-bieu-1", "gibbon", 60 * 24 * 4, 0.92, real="dakrong-gibbon-2"
    )  # confirmed 4 days ago: public on the 0.1° grid
    events.act(db, g1, mod, "confirm", "dawn call, clear harmonics")
    events.act(db, g1, mod, "send_alert")
    g1.public_after = now - timedelta(hours=24)
    events.act(db, g1, ranger, "field_result", result="confirmed")
    events.act(db, g1, mod, "close")
    a142 = sim("B-02", "a-vuong-5", "loud_sound", 26, 0.87, real="chu-mom-ray-gunshot")
    sim("D-01", "nuoc-bieu-1", "gibbon", 48, 0.92, real="dakrong-gibbon-1")
    sim("B-02", "a-vuong-5", "machinery", 80, 0.61)
    a5 = sim("A-01", "nuoc-buou", "loud_sound", 60 * 6, 0.55)
    events.act(db, a5, mod, "false_alarm", "falling branch")
    sim("J-02", "site-j1", "dolphin", 30, 0.91, region="jeju")

    # --- community reports (sample, residents' own words kept as written) ---
    def rep(code, pid, cat, title, text, place, hours_ago, status, due_days, **kw):
        r = Report(
            code=code,
            check_key=SAMPLE_REPORT_KEYS[code],
            region="da-nang",
            project_id=pid,
            category=cat,
            title=title,
            text=text,
            language="vi",
            place=place,
            happened_at=now - timedelta(hours=hours_ago),
            created_at=now - timedelta(hours=hours_ago),
            reporter_name="Sample resident",
            reporter_contact="+84 *** *** 123",
            keep_private=True,
            status=status,
            reply_due=today + timedelta(days=due_days) if due_days is not None else None,
            is_sample=True,
            **kw,
        )
        db.add(r)
        db.flush()
        audit.append(
            db,
            "resident",
            "report.received",
            "report",
            code,
            {"category": cat},
            at=now - timedelta(hours=hours_ago),
        )
        return r

    rep(
        "EL-019",
        "nuoc-buou",
        "water",
        "Cảnh báo nước dâng",
        "Nước suối lên nhanh sau khi xả, không nghe còi báo.",
        "Hạ lưu Nước Bươu",
        24 * 12,
        "closed",
        None,
    )
    rep(
        "EL-024",
        "nuoc-buou",
        "forest",
        "Cá chết dưới suối",
        "Có nhiều cá chết ở đoạn suối dưới nhà máy.",
        "Dưới nhà máy Nước Bươu",
        30,
        "reopened",
        2,
    )
    rep(
        "EL-025",
        "a-vuong-5",
        "noise",
        "Tiếng ồn sau 17:00",
        "Máy móc vẫn chạy sau 17 giờ.",
        "Gần A Vương 5",
        26,
        "accepted",
        3,
        linked_to="EL-026",
    )
    el26 = rep(
        "EL-026",
        "a-vuong-5",
        "noise",
        "Tiếng ồn thi công sau 18:00",
        "Tôi lại nghe tiếng máy móc sau 18:00, gần bìa rừng.",
        "Gần A Vương 5, bìa rừng",
        5,
        "being_fixed",
        2,
        attachment="noise-recording.wav",
        linked_event=a142.code,
    )
    rep(
        "EL-027",
        "nuoc-bieu-1",
        "landslide",
        "Nứt đường lên đồi",
        "Đường lên đồi có vết nứt dài sau mưa.",
        "Gần Nước Biêu 1",
        3,
        "new",
        3,
    )
    rep(
        "EL-028",
        "song-tranh-5",
        "other",
        "Hỏi về sử dụng đất",
        "Đất rẫy của gia đình có nằm trong khu dự án không?",
        "Hiệp Đức",
        7,
        "question",
        9,
    )
    db.add_all(
        [
            ReportMessage(
                report_code="EL-026",
                author_kind="moderator",
                text="Cảm ơn bạn. Chúng tôi đã so sánh bản ghi của bạn với trạm thu âm gần dự án.",
                at=now - timedelta(hours=4),
            ),
            ReportMessage(
                report_code="EL-026",
                author_kind="developer",
                author_org="Sample Energy Co.",
                text="Ca đêm đã dừng. Chúng tôi sẽ công bố lịch làm việc mới vào ngày mai.",
                at=now - timedelta(hours=3),
            ),
        ]
    )
    for action in ("report.accept", "report.reply_developer"):
        audit.append(
            db,
            "ha-le" if action == "report.accept" else "minh-tran",
            action,
            "report",
            el26.code,
            public=action == "report.reply_developer",
        )

    # --- documents ---
    db.add(
        Document(
            id="plan-417",
            project_id=None,
            region="da-nang",
            title="Plan 417/KH-UBND: small hydropower candidates 2026-2030 (annex II)",
            kind="plan",
            fmt="PDF",
            status="in_force",
            updated=d("2026-08-18"),
            url=PLAN_417,
            is_sample=False,
        )
    )
    docs = [
        (
            "avuong5-construction-plan",
            "a-vuong-5",
            "Construction plan, phase 1",
            "construction_plan",
            4.2,
            24,
            3,
            "public",
            "open_for_comments",
            today - timedelta(days=6),
            18,
            11,
        ),
        (
            "avuong5-eia-summary",
            "a-vuong-5",
            "Environmental assessment summary",
            "assessment",
            1.1,
            6,
            1,
            "public",
            "approved",
            d("2026-12-02"),
            0,
            0,
        ),
        (
            "avuong5-dam-safety",
            "a-vuong-5",
            "Dam safety and flood plan",
            "safety_plan",
            2.8,
            30,
            2,
            "public",
            "approved",
            d("2026-11-28"),
            0,
            0,
        ),
        (
            "avuong5-noise-photos",
            "a-vuong-5",
            "Noise barrier photos",
            "evidence",
            18.0,
            None,
            1,
            "private",
            "to_check",
            today,
            0,
            0,
        ),
        (
            "songtranh5-land-use",
            "song-tranh-5",
            "Land use and resettlement plan",
            "land_plan",
            3.6,
            40,
            1,
            "public",
            "open_for_comments",
            d("2026-11-21"),
            7,
            2,
        ),
        (
            "nuocbuou-operating-rules",
            "nuoc-buou",
            "Reservoir operating rules",
            "operating_rules",
            0.9,
            12,
            1,
            "public",
            "in_force",
            d("2026-10-10"),
            0,
            0,
        ),
        (
            "nuocbuou-water-dec",
            "nuoc-buou",
            "Monthly water report, December",
            "report",
            0.6,
            8,
            1,
            "private",
            "to_check",
            today - timedelta(days=1),
            0,
            0,
        ),
    ]
    for did, pid, title, kind, size, pages, ver, vis, status, upd_, comments, answered in docs:
        db.add(
            Document(
                id=did,
                project_id=pid,
                region="da-nang",
                title=title,
                kind=kind,
                size_mb=size,
                pages=pages,
                version=ver,
                visibility=vis,
                status=status,
                updated=upd_,
                comments=comments,
                answered=answered,
                comments_close=(today + timedelta(days=11)) if status == "open_for_comments" else None,
                schedule="feb_may" if did == "avuong5-construction-plan" else None,
                summary="access_road_river_diversion_wall" if did == "avuong5-construction-plan" else None,
            )
        )

    # --- commitments ---
    for pid, title, source, checked, due, status, detail in [
        (
            "a-vuong-5",
            "Noise barrier on the access road",
            "Assessment, section 4.2",
            "photo_moderator",
            (today - timedelta(days=3)).isoformat(),
            "late",
            None,
        ),
        (
            "a-vuong-5",
            "No machinery 05:00-07:00",
            "Assessment, section 4.1",
            "recorders",
            "daily",
            "kept",
            "21/21",
        ),
        (
            "a-vuong-5",
            "Replant 2 ha of forest edge",
            "Assessment, section 5.3",
            "photo_moderator",
            "2027-03-31",
            "in_progress",
            "40",
        ),
        ("nuoc-buou", "Monthly water report", "Operating rules", "document", "2026-12-31", "due_soon", None),
        (
            "song-tranh-5",
            "Answer every public comment",
            "Consultation, Decree 08/2022",
            "moderator",
            (today + timedelta(days=9)).isoformat(),
            "in_progress",
            "2/7",
        ),
        (
            "site-j1",
            "Dolphin watch before piling",
            "Construction permit",
            "officer",
            "every_start",
            "kept",
            None,
        ),
    ]:
        db.add(
            Commitment(
                project_id=pid,
                title=title,
                source=source,
                checked_by=checked,
                due=due,
                status=status,
                detail=detail,
            )
        )

    db.add(
        Campaign(
            code="EC-001",
            region="da-nang",
            project_id="a-vuong-5",
            from_report="EL-026",
            title="Check noise and protect wildlife near A Vương 5",
            start=today,
            end=today + timedelta(days=4),
            tasks=[
                {"title": "visit_place", "owner": "field_team", "due": today.isoformat(), "status": "done"},
                {"title": "compare_hours", "owner": "moderator", "due": today.isoformat(), "status": "done"},
                {
                    "title": "agree_fix",
                    "owner": "environmental_officer",
                    "due": (today + timedelta(days=2)).isoformat(),
                    "status": "now",
                },
                {
                    "title": "publish_result",
                    "owner": "moderator",
                    "due": (today + timedelta(days=4)).isoformat(),
                    "status": "next",
                },
            ],
        )
    )
    seed_impact(db, now)


def seed_impact(db: Session, now: datetime) -> None:
    """P0-65 sample: equipment heard outside its work window at A Vương 5, switched off after a person
    approved it, then read on the site meter. Invented operation log and meter readings (simulated); the
    draw matches the machine (37 kW compressor, 75 kW crusher, 22 kW pumps, 45 kW tunnel fan)."""
    local = timezone(timedelta(hours=7))
    day = now.astimezone(local).date()

    def at(days_ago: int, hhmm: str) -> datetime:
        h, m = map(int, hhmm.split(":"))
        return datetime.combine(day - timedelta(days=days_ago), time(h, m), local).astimezone(UTC)

    rows = [
        # (code, days ago, heard at, station, equipment, trigger, action),
        # (approved after min, runtime avoided min, baseline Wh, after Wh, conflict, resolved after min)
        (
            ("OP-0001", 26, "17:35", "B-02", "crusher", "outside_work_hours", "switch_off"),
            (8, 85, 106_250, 1_100, False, None),
        ),
        (
            ("OP-0002", 19, "05:12", "B-02", "air_compressor", "quiet_hours", "switch_off"),
            (6, 100, 61_700, 600, True, 113),
        ),
        (
            ("OP-0003", 12, "22:10", "B-04", "dewatering_pump", "outside_work_hours", "standby"),
            (15, 420, 154_000, 18_500, False, None),
        ),
        (
            ("OP-0004", 6, "09:40", "B-02", "tunnel_fan", "idle_during_pause", "standby"),
            (5, 120, 90_000, 2_000, True, 180),
        ),
        (
            ("OP-0005", 2, "05:25", "B-02", "air_compressor", "quiet_hours", "switch_off"),
            (7, 95, 58_600, 500, True, None),
        ),
        (  # heard yesterday evening, still waiting for a person
            ("OP-0006", 1, "18:20", "B-02", "batching_plant", "outside_work_hours", "switch_off"),
            (None, None, None, None, False, None),
        ),
    ]
    for (code, ago, hhmm, sid, equip, trigger, action), (appr, runtime, base, after, conflict, res) in rows:
        heard = at(ago, hhmm)
        db.add(
            ImpactAction(
                code=code,
                region="da-nang",
                project_id="a-vuong-5",
                station_id=sid,
                equipment=equip,
                trigger=trigger,
                action=action,
                heard_at=heard,
                approved_by="lan-nguyen" if appr is not None else None,
                approved_at=heard + timedelta(minutes=appr) if appr is not None else None,
                runtime_avoided_min=runtime,
                baseline_wh=base,
                after_wh=after,
                log_quality="simulated",
                meter_quality="simulated",
                conflict=conflict,
                resolved_by="ha-le" if res is not None else None,
                resolved_at=heard + timedelta(minutes=res) if res is not None else None,
                is_sample=True,
            )
        )


def run(reset: bool) -> None:
    if reset:
        Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.query(Region).count():
            print("already seeded (use --reset)")
            return
        seed_reference(db)
        seed_sample(db)
        db.commit()
        n = {
            s: db.query(Project).filter(Project.stage == s, Project.is_sample.is_(False)).count()
            for s in ("operating", "building", "candidate", "on_hold", "planned")
        }
        mw = sum(
            p.capacity_mw
            for p in db.query(Project).join(DecisionScore, DecisionScore.project_id == Project.id)
        )
        prec = {
            k: db.query(Project).filter(Project.location_precision == k).count()
            for k in ("site", "approximate", "estimated", "commune")
        }
        print(
            f"communes {db.query(Commune).count()}; real projects by stage {n}; "
            f"candidate MW {mw:g}; precision {prec}"
        )


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--reset", action="store_true")
    run(ap.parse_args().reset)
