"""All phase-0 tables. Events and logs store codes and values, never sentences (UI translates)."""

import secrets
import uuid
from datetime import UTC, date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(UTC)


def aware(dt: datetime | None) -> datetime | None:
    """SQLite drops tzinfo; PostgreSQL keeps it. Treat naive values as UTC."""
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


# Report codes count up (EL-036), so a resident also gets a random key (EL-036-K7Q3). The alphabet has
# no 0/O or 1/I/L, so a key read aloud or copied by hand stays the same. 31^4 = 923,521 keys per code.
REPORT_KEY_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
REPORT_KEY_LENGTH = 4


def new_report_key() -> str:
    return "".join(secrets.choice(REPORT_KEY_ALPHABET) for _ in range(REPORT_KEY_LENGTH))


# --- Places and plants -----------------------------------------------------------------------------


class Region(Base):
    __tablename__ = "regions"
    code: Mapped[str] = mapped_column(String(32), primary_key=True)  # da-nang, jeju
    name: Mapped[str] = mapped_column(String(64))
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)


class Commune(Base):
    __tablename__ = "communes"
    pcode: Mapped[str] = mapped_column(String(16), primary_key=True)  # HDX adm2 pcode
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    name: Mapped[str] = mapped_column(String(64))
    area_km2: Mapped[float] = mapped_column(Float)
    tree_cover_pct: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    lat: Mapped[float] = mapped_column(Float)
    reserve: Mapped[str | None] = mapped_column(String(80), nullable=True)
    mw_operating: Mapped[float] = mapped_column(Float, default=0)
    mw_under_construction: Mapped[float] = mapped_column(Float, default=0)
    mw_candidate: Mapped[float] = mapped_column(Float, default=0)


class Project(Base):
    """A power project: real plant from the team data, or a sample project (is_sample)."""

    __tablename__ = "projects"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)  # slug
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    name: Mapped[str] = mapped_column(String(80))
    kind: Mapped[str] = mapped_column(String(24))  # hydropower, wind, solar, grid
    stage: Mapped[str] = mapped_column(String(24))  # candidate, planned, building, operating, on_hold
    capacity_mw: Mapped[float | None] = mapped_column(Float, nullable=True)
    voltage_kv: Mapped[float | None] = mapped_column(Float, nullable=True)
    generation_gwh: Mapped[float | None] = mapped_column(Float, nullable=True)
    commissioned: Mapped[str | None] = mapped_column(String(16), nullable=True)
    lon: Mapped[float] = mapped_column(Float)
    lat: Mapped[float] = mapped_column(Float)
    location_precision: Mapped[str] = mapped_column(String(16))  # site, estimated, commune
    location_source: Mapped[str] = mapped_column(Text, default="")
    data_source: Mapped[str] = mapped_column(Text, default="")
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)
    progress_pct: Mapped[int | None] = mapped_column(Integer, nullable=True)
    expected_finish: Mapped[str | None] = mapped_column(String(16), nullable=True)
    comments_close: Mapped[date | None] = mapped_column(Date, nullable=True)
    work_hours: Mapped[str | None] = mapped_column(String(32), nullable=True)
    quiet_hours: Mapped[str | None] = mapped_column(String(32), nullable=True)
    communes: Mapped[list["ProjectCommune"]] = relationship(cascade="all, delete-orphan")


class ProjectCommune(Base):
    __tablename__ = "project_communes"
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), primary_key=True)
    commune: Mapped[str] = mapped_column(ForeignKey("communes.pcode"), primary_key=True)


class DecisionScore(Base):
    """Layers 2-3 of decision support, from decision_support_demo.csv (formula, not AI)."""

    __tablename__ = "decision_scores"
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), primary_key=True)
    tree_cover_pct: Mapped[float] = mapped_column(Float)
    commune_has_reserve: Mapped[bool] = mapped_column(Boolean)
    cumulative_mw: Mapped[float] = mapped_column(Float)
    score_equal: Mapped[float] = mapped_column(Float)
    score_min: Mapped[float] = mapped_column(Float)
    score_max: Mapped[float] = mapped_column(Float)
    p_top6: Mapped[float] = mapped_column(Float)
    p_low5: Mapped[float] = mapped_column(Float)
    avoided_kt_co2: Mapped[float] = mapped_column(Float)
    onsite_audio_days: Mapped[int] = mapped_column(Integer, default=0)


class Decision(Base):
    __tablename__ = "decisions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"))
    advice: Mapped[str] = mapped_column(String(24))
    decision: Mapped[str] = mapped_column(String(24))
    reason: Mapped[str] = mapped_column(Text)
    decided_by: Mapped[str] = mapped_column(ForeignKey("persons.id"))
    ruleset_version: Mapped[str] = mapped_column(String(24))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


# --- People, organisations and the three many-to-many links ----------------------------------------


class Organisation(Base):
    __tablename__ = "organisations"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    kind: Mapped[str] = mapped_column(String(24))  # company, group, authority, ranger, moderation, ngo
    parent_id: Mapped[str | None] = mapped_column(ForeignKey("organisations.id"), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)


class Person(Base):
    __tablename__ = "persons"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    initials: Mapped[str] = mapped_column(String(4))
    site: Mapped[str] = mapped_column(String(16))  # resident, corp, admin
    role: Mapped[str] = mapped_column(String(24))  # owner, moderator, administrator, ranger, resident
    region: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)


class Membership(Base):
    __tablename__ = "memberships"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    person_id: Mapped[str] = mapped_column(ForeignKey("persons.id"))
    org_id: Mapped[str] = mapped_column(ForeignKey("organisations.id"))
    role: Mapped[str] = mapped_column(String(24))
    start: Mapped[date] = mapped_column(Date)
    end: Mapped[date | None] = mapped_column(Date, nullable=True)


class Participation(Base):
    """Organisation <-> project, with role and dates. Ending it removes access, keeps history."""

    __tablename__ = "participations"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    org_id: Mapped[str] = mapped_column(ForeignKey("organisations.id"))
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"))
    role: Mapped[str] = mapped_column(String(24))  # owner, contractor, consultant, operator
    start: Mapped[date] = mapped_column(Date)
    end: Mapped[date | None] = mapped_column(Date, nullable=True)


class ProjectRole(Base):
    """Person's role in one project (one role per project)."""

    __tablename__ = "project_roles"
    person_id: Mapped[str] = mapped_column(ForeignKey("persons.id"), primary_key=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), primary_key=True)
    role: Mapped[str] = mapped_column(String(24))  # owner, contractor, consultant, site_manager, view_only


# --- Recorders, events and the hash-chained log ----------------------------------------------------


class Station(Base):
    __tablename__ = "stations"
    id: Mapped[str] = mapped_column(String(16), primary_key=True)  # B-02, MIC-LAPTOP
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    project_id: Mapped[str | None] = mapped_column(ForeignKey("projects.id"), nullable=True)
    place: Mapped[str] = mapped_column(String(32))  # code: forest_edge, stream_bank, ridge, laptop
    lon: Mapped[float] = mapped_column(Float)  # exact: never sent to the public
    lat: Mapped[float] = mapped_column(Float)
    battery_pct: Mapped[int] = mapped_column(Integer, default=100)
    online: Mapped[bool] = mapped_column(Boolean, default=True)
    last_upload: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    model: Mapped[str] = mapped_column(String(32), default="loudness_threshold")
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)


class Event(Base):
    __tablename__ = "events"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(16), unique=True)  # AL-0142
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    station_id: Mapped[str] = mapped_column(ForeignKey("stations.id"))
    project_id: Mapped[str | None] = mapped_column(ForeignKey("projects.id"), nullable=True)
    label: Mapped[str] = mapped_column(String(24))  # loud_sound, gunshot, gibbon, machinery
    detector: Mapped[str] = mapped_column(String(32))  # loudness_threshold | <onnx model name>
    score: Mapped[float] = mapped_column(Float)  # detector score; not a probability for loudness
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)  # only for ONNX models
    noise_db: Mapped[float] = mapped_column(Float)
    peak_dbfs: Mapped[float] = mapped_column(Float)
    windows: Mapped[int] = mapped_column(Integer, default=1)
    start: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    end: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    step: Mapped[int] = mapped_column(Integer, default=1)  # 1..7, current step
    status: Mapped[str] = mapped_column(String(24), default="open")  # open, false_alarm, closed
    source: Mapped[str] = mapped_column(String(16))  # microphone, sample
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    public_after: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class EventClip(Base):
    """Sound a person listens to at step 4: only the windows above the threshold, 16 kHz mono WAV.

    `synthetic` marks sound made by the seed or the sample button (not a recording). Served only to
    moderators and rangers; never public, never in git.
    """

    __tablename__ = "event_clips"
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("events.id"), primary_key=True)
    wav: Mapped[bytes] = mapped_column(LargeBinary)
    seconds: Mapped[float] = mapped_column(Float)
    synthetic: Mapped[bool] = mapped_column(Boolean)
    # key of a real recording from an open dataset (modules/events/dataset.py), played behind a sample event
    source: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AuditEntry(Base):
    """Append-only, hash-chained. One global chain; hash covers codes and values only."""

    __tablename__ = "audit_log"
    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    actor: Mapped[str] = mapped_column(String(48))  # person id or "system"
    action: Mapped[str] = mapped_column(String(48))  # code, e.g. event.step_done
    object_type: Mapped[str] = mapped_column(String(24))
    object_id: Mapped[str] = mapped_column(String(48))
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    public: Mapped[bool] = mapped_column(Boolean, default=False)
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64))


# --- Community reports, documents, commitments, campaigns ------------------------------------------


class Report(Base):
    __tablename__ = "reports"
    code: Mapped[str] = mapped_column(String(16), primary_key=True)  # EL-026
    check_key: Mapped[str] = mapped_column(String(8), default=new_report_key)  # given to the resident only
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    project_id: Mapped[str | None] = mapped_column(ForeignKey("projects.id"), nullable=True)
    category: Mapped[str] = mapped_column(String(24))  # noise, water, power_line, forest, landslide, other
    title: Mapped[str] = mapped_column(String(120))  # resident's own words, kept as written
    text: Mapped[str] = mapped_column(Text)
    language: Mapped[str] = mapped_column(String(4), default="vi")
    place: Mapped[str] = mapped_column(String(120))
    lon: Mapped[float | None] = mapped_column(Float, nullable=True)  # exact: reviewers only
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    happened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    reporter_name: Mapped[str | None] = mapped_column(String(80), nullable=True)  # never public
    reporter_contact: Mapped[str | None] = mapped_column(String(80), nullable=True)  # never public
    keep_private: Mapped[bool] = mapped_column(Boolean, default=True)
    attachment: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="new")
    # new, accepted, being_fixed, closed, rejected, reopened, question
    reply_due: Mapped[date | None] = mapped_column(Date, nullable=True)
    linked_to: Mapped[str | None] = mapped_column(String(16), nullable=True)
    linked_event: Mapped[str | None] = mapped_column(String(16), nullable=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class ReportMessage(Base):
    __tablename__ = "report_messages"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    report_code: Mapped[str] = mapped_column(ForeignKey("reports.code"))
    author_kind: Mapped[str] = mapped_column(String(16))  # resident, developer, moderator
    author_org: Mapped[str | None] = mapped_column(String(48), nullable=True)
    text: Mapped[str] = mapped_column(Text)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Document(Base):
    __tablename__ = "documents"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    project_id: Mapped[str | None] = mapped_column(ForeignKey("projects.id"), nullable=True)
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    title: Mapped[str] = mapped_column(String(160))
    kind: Mapped[str] = mapped_column(String(24))  # construction_plan, assessment, safety_plan, ...
    fmt: Mapped[str] = mapped_column(String(8), default="PDF")
    size_mb: Mapped[float | None] = mapped_column(Float, nullable=True)
    pages: Mapped[int | None] = mapped_column(Integer, nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    visibility: Mapped[str] = mapped_column(String(8), default="public")  # public, private
    status: Mapped[str] = mapped_column(String(24))  # open_for_comments, approved, in_force, to_check
    updated: Mapped[date] = mapped_column(Date)
    url: Mapped[str | None] = mapped_column(Text, nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    comments_close: Mapped[date | None] = mapped_column(Date, nullable=True)
    schedule: Mapped[str | None] = mapped_column(String(64), nullable=True)
    comments: Mapped[int] = mapped_column(Integer, default=0)
    answered: Mapped[int] = mapped_column(Integer, default=0)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)


class Commitment(Base):
    __tablename__ = "commitments"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"))
    title: Mapped[str] = mapped_column(String(120))
    source: Mapped[str] = mapped_column(String(80))
    checked_by: Mapped[str] = mapped_column(String(24))  # recorders, document, photo_moderator, officer
    due: Mapped[str] = mapped_column(String(16))  # ISO date or "daily" / "every_start"
    status: Mapped[str] = mapped_column(String(16))  # kept, late, due_soon, in_progress
    detail: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)


class Campaign(Base):
    __tablename__ = "campaigns"
    code: Mapped[str] = mapped_column(String(16), primary_key=True)
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"))
    from_report: Mapped[str | None] = mapped_column(String(16), nullable=True)
    title: Mapped[str] = mapped_column(String(120))
    start: Mapped[date] = mapped_column(Date)
    end: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(16), default="active")
    tasks: Mapped[list] = mapped_column(JSON, default=list)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)


# --- Net-zero impact (P0-65) -----------------------------------------------------------------------


class ImpactAction(Base):
    """An operational action that followed a detection, and what it saved on the meter.

    A recorder hears equipment running outside its work window, or left on during a wildlife pause; a
    person approves switching it off; the site meter is read for the same window before and after.
    `log_quality` (runtime from the operation log) and `meter_quality` (both meter readings) are
    measured, estimated or simulated: sample rows are simulated. `conflict` marks equipment sound in a
    sensitive time or place; only the person in charge marks it resolved.
    """

    __tablename__ = "impact_actions"
    code: Mapped[str] = mapped_column(String(16), primary_key=True)  # OP-0001
    region: Mapped[str] = mapped_column(ForeignKey("regions.code"))
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"))
    station_id: Mapped[str | None] = mapped_column(ForeignKey("stations.id"), nullable=True)  # heard by
    event_code: Mapped[str | None] = mapped_column(String(16), nullable=True)
    equipment: Mapped[str] = mapped_column(String(24))  # air_compressor, crusher, dewatering_pump, ...
    trigger: Mapped[str] = mapped_column(String(24))  # outside_work_hours, quiet_hours, idle_during_pause
    action: Mapped[str] = mapped_column(String(24))  # switch_off, standby
    heard_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    approved_by: Mapped[str | None] = mapped_column(ForeignKey("persons.id"), nullable=True)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    runtime_avoided_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    baseline_wh: Mapped[float | None] = mapped_column(Float, nullable=True)  # same window, before
    after_wh: Mapped[float | None] = mapped_column(Float, nullable=True)  # same window, after the action
    log_quality: Mapped[str] = mapped_column(String(12), default="simulated")
    meter_quality: Mapped[str] = mapped_column(String(12), default="simulated")
    conflict: Mapped[bool] = mapped_column(Boolean, default=False)
    resolved_by: Mapped[str | None] = mapped_column(ForeignKey("persons.id"), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=True)
