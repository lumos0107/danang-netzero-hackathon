/** Shapes returned by the EcoListen API (apps/api). Codes are translated in the UI, never shown raw. */

import type { ClipMeta } from "./clipNote";

export type Stage = "candidate" | "planned" | "building" | "operating" | "on_hold";
export type Precision = "site" | "approximate" | "estimated" | "commune";

export type Project = {
  id: string;
  name: string;
  region: string;
  kind: string;
  stage: Stage;
  capacity_mw: number | null;
  voltage_kv: number | null;
  lon: number;
  lat: number;
  location_precision: Precision;
  location_source: string;
  data_source: string;
  communes: string[];
  commissioned: string | null;
  expected_finish: string | null;
  comments_close: string | null;
  open_reports: number;
  is_sample: boolean;
};

export type Commune = {
  pcode: string;
  name: string;
  lon: number;
  lat: number;
  area_km2: number;
  tree_cover_pct: number;
  reserve: string | null;
  mw_operating?: number;
  mw_under_construction?: number;
  mw_candidate?: number;
  mw_total?: number;
};

export type SpeciesArea = {
  code: string;
  label: string;
  date: string;
  cell: { lon: number; lat: number; size_deg: number };
  protected: boolean;
  is_demo: boolean;
};

export type MapData = {
  region: string;
  projects: Project[];
  communes: Commune[];
  reports: { code: string; category: string; project_id: string; lon: number; lat: number }[];
  species_areas: SpeciesArea[];
  pending_publication: number;
  public_rules: { grid_deg: number; delay_hours: number };
};

export type Region = {
  code: string;
  name: string;
  center: [number, number];
  zoom: number;
  basemap: string;
  projects: number;
  is_sample: boolean;
};

export type Doc = {
  id: string;
  project_id: string | null;
  project_name?: string;
  title: string;
  kind: string;
  fmt: string;
  size_mb: number | null;
  pages: number | null;
  version: number;
  visibility: string;
  status: string;
  updated: string;
  url: string | null;
  summary: string | null;
  comments_close: string | null;
  schedule: string | null;
  comments: number;
  answered: number;
  is_sample: boolean;
};

export type HistoryItem = {
  seq: number;
  at: string;
  actor: string;
  /** the person's name; null for system steps */
  actor_name?: string | null;
  action: string;
  data: Record<string, unknown>;
  hash: string;
};

export type EventOut = {
  code: string;
  id: string;
  region: string;
  station: string;
  station_place: string;
  project_id: string | null;
  label: string;
  detector: string;
  score: number;
  confidence: number | null;
  noise_db: number;
  peak_dbfs: number;
  windows: number;
  start: string;
  end: string;
  step: number;
  status: "open" | "false_alarm" | "closed";
  progress: number;
  next_actor: string | null;
  allowed_actions: string[];
  source: string;
  is_demo: boolean;
  public_after: string | null;
  linked_reports: string[];
  /** Sound kept for review (staff only); synthetic = made for a sample event, not recorded. */
  clip: ClipMeta | null;
  urgency?: string;
  history?: HistoryItem[];
  chain_ok?: boolean;
};

export type ReportMessage = { author_kind: string; author_org: string | null; text: string; at: string };

export type Report = {
  code: string;
  /** EL-036-K7Q3: returned only to the resident who sent the report or gave the key */
  lookup_code?: string;
  region: string;
  project_id: string | null;
  project_name: string | null;
  category: string;
  title: string;
  text: string;
  language: string;
  place: string;
  happened_at: string;
  created_at: string;
  status: string;
  reply_due: string | null;
  linked_to: string | null;
  linked_event: string | null;
  attachment: string | null;
  keep_private: boolean;
  is_sample: boolean;
  messages: ReportMessage[];
  timeline: { action: string; at: string; data: Record<string, unknown> }[];
  reporter?: { name: string; contact: string };
  /** the point the resident pinned: moderators only, opened with the contact details */
  exact?: { lon: number | null; lat: number | null };
};

export type ProjectDetail = Project & {
  work_hours: string | null;
  quiet_hours: string | null;
  progress_pct: number | null;
  communes_detail: { pcode: string; name: string; tree_cover_pct: number; reserve: string | null }[];
  documents: Doc[];
  heard: { code: string; label: string; start: string; state: string; is_demo: boolean }[];
  recorders: number;
  reports: { code: string; title: string; status: string; category: string }[];
  owner: { name: string; is_sample: boolean } | null;
};

export type Candidate = {
  project_id: string;
  name: string;
  capacity_mw: number;
  communes: string[];
  advice: "avoid_first" | "survey_more" | "may_proceed";
  blocking_rules: string[];
  score: number;
  score_range: [number, number];
  level: "high" | "medium" | "low";
  p_top6: number;
  components: { tree_cover_pct: number; commune_has_reserve: boolean; cumulative_mw: number };
  weights: Record<string, number>;
  avoided_kt_co2: number;
  avoided_co2_assumption: { capacity_factor: number; grid_emission_factor_t_per_mwh: number };
  onsite_audio_days: number;
  min_onsite_audio_days: number;
  missing: string[];
  ruleset_version: string;
  data_snapshot: string;
  is_demo: boolean;
  lon: number;
  lat: number;
  location_precision: Precision;
};

export type Decisions = { candidates: Candidate[]; communes: Commune[] };

export type Commitment = {
  id: number;
  project_id: string;
  project_name?: string;
  title: string;
  source: string;
  checked_by: string;
  due: string;
  status: string;
  detail: string | null;
  is_sample: boolean;
};

export type Scope = {
  person: { id: string; name: string; initials: string; role: string };
  organisations: {
    id: string;
    name: string;
    kind: string;
    role: string;
    is_sample: boolean;
    regions: { code: string; name: string; projects: number }[];
    projects: { id: string; name: string; region: string; kind: string; capacity_mw: number; alerts: number }[];
  }[];
};

export type PortfolioProject = Project & {
  alerts: number;
  overdue: number;
  next_deadline: { due: string; title: string } | null;
};

export type Station = {
  id: string;
  region?: string;
  project_id?: string;
  project_name?: string;
  place: string;
  battery_pct: number;
  online: boolean;
  last_upload: string;
  model?: string;
  is_sample?: boolean;
};

export type CorpDetail = Project & {
  alerts: { code: string; label: string; step: number; status: string; start: string; is_demo: boolean }[];
  overdue: number;
  next_deadline: { due: string; title: string } | null;
  progress_pct: number | null;
  work_hours: string | null;
  quiet_hours: string | null;
  companies: { role: string; name: string; end: string | null }[];
  stations: Station[];
  zone: { lon: number; lat: number; radius_km: number };
  commitments: Commitment[];
  /** rule-based advice for candidates (not a human decision, not AI) */
  decision: Candidate | null;
  documents: Doc[];
};

/** P0-65: how sure a figure is. A computed figure takes the weakest of its inputs; null = no input yet. */
export type Quality = "measured" | "estimated" | "simulated";

export type ImpactKpi = {
  value: number;
  unit: string;
  quality: Quality | null;
  source: string;
  waiting?: number;
};

export type GridFactor = {
  kg_co2_per_kwh: number;
  gas: string;
  year: number;
  grid: string;
  issuer: string;
  document: string | null;
  issued: string;
  url: string;
};

export type ImpactRegion = {
  code: string;
  baseline_wh: number;
  after_wh: number;
  saved_wh: number;
  monitoring_wh: number;
  monitoring: { stations: number; station_w: number; projects: number; server_share_w: number; hours: number };
  net_wh: number;
  co2_g: number;
  factor: GridFactor;
};

export type ImpactAction = {
  code: string;
  project_id: string;
  project_name: string;
  region: string;
  station_id: string | null;
  event_code: string | null;
  equipment: string;
  trigger: string;
  action: string;
  heard_at: string;
  approved_by: string | null;
  approved_at: string | null;
  runtime_avoided_min: number | null;
  baseline_wh: number | null;
  after_wh: number | null;
  saved_wh: number | null;
  co2_g: number | null;
  state: "waiting_approval" | "waiting_meter" | "verified";
  conflict: "none" | "resolved" | "waiting";
  resolved_by: string | null;
  log_quality: Quality;
  meter_quality: Quality;
  is_sample: boolean;
};

export type ImpactKey =
  | "runtime_avoided_min"
  | "electricity_saved_wh"
  | "monitoring_wh"
  | "net_saved_wh"
  | "avoided_co2_g"
  | "conflicts_resolved";

export type Impact = {
  period: { start: string; end: string; days: number };
  kpis: Record<ImpactKey, ImpactKpi>;
  regions: ImpactRegion[];
  flow: {
    stations: number;
    station_hours: number;
    detector: string;
    detections: number;
    wildlife: number;
    equipment: number;
    conflicts: number;
    approved: number;
    waiting_approval: number;
    verified: number;
  };
  actions: ImpactAction[];
};
