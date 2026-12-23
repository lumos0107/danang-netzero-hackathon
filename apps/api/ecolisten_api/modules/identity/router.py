from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import Person
from .service import current_person, person_orgs

router = APIRouter(prefix="/api", tags=["identity"])


def person_out(db: Session, p: Person) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "initials": p.initials,
        "site": p.site,
        "role": p.role,
        "region": p.region,
        "orgs": [{"id": o.id, "name": o.name, "role": r} for o, r in person_orgs(db, p)],
        "is_sample": p.is_sample,
    }


@router.get("/personas")
def personas(db: Session = Depends(get_db)):
    """Sample people to sign in as. Phase 0 has no real authentication."""
    return [
        person_out(db, p)
        for p in db.scalars(select(Person).where(Person.site != "resident").order_by(Person.site))
    ]


@router.get("/me")
def me(person: Person | None = Depends(current_person), db: Session = Depends(get_db)):
    return person_out(db, person) if person else None
