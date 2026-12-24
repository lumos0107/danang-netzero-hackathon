import os

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["VIETMAP_API_KEY"] = "TEST-SECRET-KEY-123"
os.environ["DATASET_AUDIO_DIR"] = "/nonexistent/dataset-audio"  # tests never use fetched recordings

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from ecolisten_api.db import Base, SessionLocal, engine  # noqa: E402
from ecolisten_api.main import app  # noqa: E402
from ecolisten_api.seed import seed_reference, seed_sample  # noqa: E402


@pytest.fixture()
def db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    s = SessionLocal()
    seed_reference(s)
    seed_sample(s)
    s.commit()
    yield s
    s.close()


@pytest.fixture()
def client(db):
    return TestClient(app)


def as_(client: TestClient, persona: str | None) -> TestClient:
    client.cookies.clear()
    if persona:
        client.cookies.set("persona", persona)
    return client
