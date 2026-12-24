"""Corp (developer) site. Every request names an organisation and is checked against the person's links."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ...core import audit
from ...db import get_db
from ...models import (
    Commitment,
    Commune,
    DecisionScore,
    Document,
    Event,
    Organisation,
    Participation,
    Person,
    Project,
    ProjectRole,
    Region,
    Report,
    Station,
)
from ..decisions.service import evaluate
from ..identity.service import check_project, person_orgs, require_person, visible_projects
from ..reports.router import report_out
from ..sites.router import OPEN_REPORT, document_out, project_brief
from .impact import impact

router = APIRouter(prefix="/api/corp", tags=["corp"])


def corp_person(person: Person = Depends(require_person)) -> Person:
    if person.site != "corp":
        raise HTTPException(403, "corp_only")
    return person


def scoped(db: Session, person: Person, org: str, region: str, project: str) -> list[Project]:
    projects = visible_projects(db, person, org)
    if not projects and org not in {o.id for o, _ in person_orgs(db, person)}:
        raise HTTPException(403, "organisation_out_of_scope")
    if region != "all":
        projects = [p for p in projects if p.region == region]
    if project != "all":
        projects = [check_project(db, person, org, project)]
    return projects


def overdue(db: Session, pid: str) -> int:
    return (
        db.scalar(
            select(func.count())
            .select_from(Commitment)
            .where(Commitment.project_id == pid, Commitment.status == "late")
        )
        or 0
    )


def project_row(db: Session, p: Project) -> dict:
    row = project_brief(db, p)
    row["alerts"] = (
        db.scalar(
            select(func.count())
            .select_from(Event)
            .where(Event.project_id == p.id, Event.status == "open", Event.step >= 5)
        )
        or 0
    )
    row["overdue"] = overdue(db, p.id)
    late = db.scalars(
        select(Commitment).where(Commitment.project_id == p.id).order_by(Commitment.due)
    ).first()
    row["next_deadline"] = {"due": late.due, "title": late.title} if late else None
    return row


@router.get("/scopes")
def scopes(db: Session = Depends(get_db), person: Person = Depends(corp_person)):
    orgs = []
    for org, role in person_orgs(db, person):
        projects = visible_projects(db, person, org.id)
        regions = sorted({p.region for p in projects})
        orgs.append(
            {
                "id": org.id,
                "name": org.name,
                "kind": org.kind,
                "role": role,
                "is_sample": org.is_sample,
                "regions": [
                    {
                        "code": r,
                        "name": db.get(Region, r).name,
                        "projects": sum(1 for p in projects if p.region == r),
                    }
                    for r in regions
                ],
                "projects": [
                    {
                        "id": p.id,
                        "name": p.name,
                        "region": p.region,
                        "kind": p.kind,
                        "capacity_mw": p.capacity_mw,
                        "alerts": db.scalar(
                            select(func.count())
                            .select_from(Event)
                            .where(Event.project_id == p.id, Event.status == "open", Event.step >= 5)
                        )
                        or 0,
                    }
                    for p in projects
                ],
            }
        )
    return {
        "person": {"id": person.id, "name": person.name, "initials": person.initials, "role": person.role},
        "organisations": orgs,
    }


@router.get("/{org}/{region}/{project}/portfolio")
def portfolio(
    org: str, region: str, project: str, db: Session = Depends(get_db), person: Person = Depends(corp_person)
):
    projects = scoped(db, person, org, region, project)
    rows = [project_row(db, p) for p in projects]
    pids = [p.id for p in projects]
    reports = (
        db.scalar(
            select(func.count())
            .select_from(Report)
            .where(Report.project_id.in_(pids), Report.status.in_(OPEN_REPORT))
        )
        or 0
    )
    return {
        "projects": rows,
        "stats": {
            "projects": len(rows),
            "regions": len({p.region for p in projects}),
            "by_stage": {s: sum(1 for p in projects if p.stage == s) for s in {p.stage for p in projects}},
            "open_reports": reports,
            "alerts": sum(r["alerts"] for r in rows),
            "overdue": sum(r["overdue"] for r in rows),
        },
    }


@router.get("/{org}/{region}/{project}/detail")
def detail(
    org: str, region: str, project: str, db: Session = Depends(get_db), person: Person = Depends(corp_person)
):
    if project == "all":
        raise HTTPException(422, "choose_a_project")
    p = check_project(db, person, org, project)
    stations = list(db.scalars(select(Station).where(Station.project_id == p.id)))
    parts = db.scalars(select(Participation).where(Participation.project_id == p.id))
    s = db.get(DecisionScore, p.id)
    out = project_row(db, p)
    out.update(
        {
            "progress_pct": p.progress_pct,
            "work_hours": p.work_hours,
            "quiet_hours": p.quiet_hours,
            "companies": [
                {
                    "role": x.role,
                    "name": db.get(Organisation, x.org_id).name,
                    "end": x.end.isoformat() if x.end else None,
                }
                for x in parts
            ],
            # developers see the zone, never the recorder points or species points
            "stations": [
                {
                    "id": st.id,
                    "place": st.place,
                    "online": st.online,
                    "battery_pct": st.battery_pct,
                    "last_upload": st.last_upload.isoformat(),
                }
                for st in stations
            ],
            "zone": {"lon": round(p.lon, 2), "lat": round(p.lat, 2), "radius_km": 10},
            "commitments": [
                commitment_out(c) for c in db.scalars(select(Commitment).where(Commitment.project_id == p.id))
            ],
            "decision": evaluate(p, s) if s else None,
            "alerts": [
                {
                    "code": e.code,
                    "label": e.label,
                    "step": e.step,
                    "status": e.status,
                    "start": e.start.isoformat(),
                    "is_demo": e.is_demo,
                }
                for e in db.scalars(
                    select(Event).where(Event.project_id == p.id).order_by(Event.start.desc())
                )
            ],
            "documents": [
                document_out(d) for d in db.scalars(select(Document).where(Document.project_id == p.id))
            ],
        }
    )
    return out


def commitment_out(c: Commitment) -> dict:
    return {
        "id": c.id,
        "project_id": c.project_id,
        "title": c.title,
        "source": c.source,
        "checked_by": c.checked_by,
        "due": c.due,
        "status": c.status,
        "detail": c.detail,
        "is_sample": c.is_sample,
    }


@router.get("/{org}/{region}/{project}/decisions")
def decisions(
    org: str, region: str, project: str, db: Session = Depends(get_db), person: Person = Depends(corp_person)
):
    """All 13 candidates are public data; the sensitivity map and comparison use the same formula."""
    scoped(db, person, org, region, project)
    out = []
    for s in db.scalars(select(DecisionScore)):
        p = db.get(Project, s.project_id)
        out.append(evaluate(p, s) | {"lon": p.lon, "lat": p.lat, "location_precision": p.location_precision})
    out.sort(key=lambda x: -x["score"])
    communes = [
        {
            "pcode": c.pcode,
            "name": c.name,
            "lon": c.lon,
            "lat": c.lat,
            "area_km2": c.area_km2,
            "tree_cover_pct": c.tree_cover_pct,
            "reserve": c.reserve,
            "mw_total": c.mw_operating + c.mw_under_construction + c.mw_candidate,
        }
        for c in db.scalars(select(Commune).where(Commune.region == "da-nang"))
    ]
    return {"candidates": out, "communes": communes}


class DecisionIn(BaseModel):
    project_id: str
    decision: str  # hold, build_with_conditions, do_not_build
    reason: str = Field(min_length=3, max_length=1000)


@router.post("/{org}/{region}/{project}/decisions")
def decide(
    org: str,
    region: str,
    project: str,
    body: DecisionIn,
    db: Session = Depends(get_db),
    person: Person = Depends(corp_person),
):
    from ...models import Decision

    scoped(db, person, org, region, project)
    s = db.get(DecisionScore, body.project_id)
    if not s or body.decision not in {"hold", "build_with_conditions", "do_not_build"}:
        raise HTTPException(422, "invalid_decision")
    ev = evaluate(db.get(Project, body.project_id), s)
    db.add(
        Decision(
            project_id=body.project_id,
            advice=ev["advice"],
            decision=body.decision,
            reason=body.reason,
            decided_by=person.id,
            ruleset_version=ev["ruleset_version"],
        )
    )
    audit.append(
        db,
        person.id,
        "decision.sent_for_approval",
        "project",
        body.project_id,
        {"advice": ev["advice"], "decision": body.decision, "ruleset": ev["ruleset_version"]},
        public=True,
    )
    db.commit()
    return {
        "ok": True,
        "advice": ev["advice"],
        "decision": body.decision,
        "state": "waiting_for_review_board",
    }


@router.get("/{org}/{region}/{project}/reports")
def reports(
    org: str, region: str, project: str, db: Session = Depends(get_db), person: Person = Depends(corp_person)
):
    pids = [p.id for p in scoped(db, person, org, region, project)]
    # only reports a moderator has accepted reach the developer; the reporter is never included
    q = select(Report).where(Report.project_id.in_(pids), Report.status != "new").order_by(Report.reply_due)
    return [report_out(db, r) for r in db.scalars(q)]


@router.get("/{org}/{region}/{project}/commitments")
def commitments(
    org: str, region: str, project: str, db: Session = Depends(get_db), person: Person = Depends(corp_person)
):
    projects = scoped(db, person, org, region, project)
    pids = [p.id for p in projects]
    names = {p.id: p.name for p in projects}
    cs = [
        commitment_out(c) | {"project_name": names[c.project_id]}
        for c in db.scalars(select(Commitment).where(Commitment.project_id.in_(pids)))
    ]
    ds = [
        document_out(d) | {"project_name": names.get(d.project_id)}
        for d in db.scalars(
            select(Document).where(Document.project_id.in_(pids)).order_by(Document.updated.desc())
        )
    ]
    return {"commitments": cs, "documents": ds}


@router.get("/{org}/{region}/{project}/impact")
def net_zero_impact(
    org: str, region: str, project: str, db: Session = Depends(get_db), person: Person = Depends(corp_person)
):
    """P0-65: approved actions, energy saved net of EcoListen's own power, and CO2 at each region's factor."""
    return impact(db, scoped(db, person, org, region, project))


@router.get("/{org}/{region}/{project}/team")
def team(
    org: str, region: str, project: str, db: Session = Depends(get_db), person: Person = Depends(corp_person)
):
    projects = scoped(db, person, org, region, project)
    pids = [p.id for p in projects]
    people = {}
    for pr in db.scalars(select(ProjectRole).where(ProjectRole.project_id.in_(pids))):
        per = db.get(Person, pr.person_id)
        orgs = person_orgs(db, per, date.today())
        people.setdefault(
            per.id,
            {
                "id": per.id,
                "name": per.name,
                "initials": per.initials,
                "org": orgs[0][0].name if orgs else None,
                "roles": {},
            },
        )
        people[per.id]["roles"][pr.project_id] = pr.role
    focus = projects[0] if projects else None
    companies = []
    if focus:
        for x in db.scalars(select(Participation).where(Participation.project_id == focus.id)):
            companies.append(
                {
                    "role": x.role,
                    "name": db.get(Organisation, x.org_id).name,
                    "end": x.end.isoformat() if x.end else None,
                }
            )
    return {
        "projects": [{"id": p.id, "name": p.name} for p in projects],
        "people": list(people.values()),
        "focus": focus.name if focus else None,
        "companies": companies,
    }
