"""Fake sign-in (sample personas) and access derived from the relationship tables.

Phase 0 has no Keycloak: the web sends the chosen persona id in the `persona` cookie.
The scope is still checked on the server for every corp request; the URL is never trusted alone.
"""

from datetime import date

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Membership, Organisation, Participation, Person, Project, ProjectRole


def active(q, model, today: date):
    return q.where(model.start <= today, or_(model.end.is_(None), model.end >= today))


def current_person(
    persona: str | None = Cookie(default=None), db: Session = Depends(get_db)
) -> Person | None:
    return db.get(Person, persona) if persona else None


def require_person(person: Person | None = Depends(current_person)) -> Person:
    if not person:
        raise HTTPException(401, "sign_in_required")
    return person


def require_role(*roles: str):
    def dep(person: Person = Depends(require_person)) -> Person:
        if person.role not in roles:
            raise HTTPException(403, "role_not_allowed")
        return person

    return dep


def org_ids_with_children(db: Session, org_id: str) -> set[str]:
    ids = {org_id}
    ids |= set(db.scalars(select(Organisation.id).where(Organisation.parent_id == org_id)))
    return ids


def person_orgs(db: Session, person: Person, today: date | None = None) -> list[tuple[Organisation, str]]:
    today = today or date.today()
    q = active(select(Membership), Membership, today).where(Membership.person_id == person.id)
    return [(db.get(Organisation, m.org_id), m.role) for m in db.scalars(q)]


def visible_projects(db: Session, person: Person, org_id: str, today: date | None = None) -> list[Project]:
    """Projects the person may see through this organisation.

    The organisation (or its subsidiaries) must take part in the project now. A member with the
    owner role sees every such project; anyone else needs a personal role on the project.
    """
    today = today or date.today()
    roles = {o.id: r for o, r in person_orgs(db, person, today)}
    if org_id not in roles:
        return []
    orgs = org_ids_with_children(db, org_id)
    q = active(select(Participation), Participation, today).where(Participation.org_id.in_(orgs))
    pids = {p.project_id for p in db.scalars(q)}
    if roles[org_id] != "owner":
        mine = set(db.scalars(select(ProjectRole.project_id).where(ProjectRole.person_id == person.id)))
        pids &= mine
    if not pids:
        return []
    return list(db.scalars(select(Project).where(Project.id.in_(pids)).order_by(Project.name)))


def sees_project(db: Session, person: Person, project_id: str | None, today: date | None = None) -> bool:
    """True when one of the person's organisations gives them this project now."""
    if project_id is None:
        return False
    return any(
        p.id == project_id
        for org, _ in person_orgs(db, person, today)
        for p in visible_projects(db, person, org.id, today)
    )


def check_project(db: Session, person: Person, org_id: str, project_id: str) -> Project:
    for p in visible_projects(db, person, org_id):
        if p.id == project_id:
            return p
    raise HTTPException(403, "project_out_of_scope")
