from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text

from .db import Base, engine
from .modules.admin.router import router as admin_router
from .modules.basemap.router import router as basemap_router
from .modules.corp.router import router as corp_router
from .modules.events.router import router as events_router
from .modules.identity.router import router as identity_router
from .modules.ingest.router import router as ingest_router
from .modules.reports.router import router as reports_router
from .modules.sites.router import router as sites_router


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # Phase 0: schema from the models. Alembic migrations start in phase 1.
    Base.metadata.create_all(engine)
    yield


app = FastAPI(
    title="EcoListen API",
    version="0.1.0",
    description="Phase-0 demo. Sample and simulated data.",
    lifespan=lifespan,
)


@app.get("/api/health")
def health():
    try:
        with engine.connect() as c:
            c.execute(text("select 1"))
        db = "ok"
    except Exception:  # noqa: BLE001
        db = "down"
    return {"status": "ok", "db": db}


for r in (
    identity_router,
    sites_router,
    events_router,
    ingest_router,
    reports_router,
    corp_router,
    admin_router,
    basemap_router,
):
    app.include_router(r)
