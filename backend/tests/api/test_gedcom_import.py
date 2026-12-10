from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from api.main import create_app

SAMPLE = b"0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I@ INDI\n1 NAME Ada /Example/\n0 TRLR\n"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "test.sqlite3"))
    with TestClient(create_app()) as client:
        yield client


def test_import_is_durable_and_readable(client):
    response = client.post("/trees/import", files={"file": ("family.ged", SAMPLE)})
    assert response.status_code == 201, response.text
    result = response.json()
    assert result["people_count"] == 1
    assert result["relationships_count"] == 0
    assert result["tree"]["title"] == "family"
    tree_id = result["tree"]["id"]
    with TestClient(create_app()) as restarted:
        graph = restarted.get(f"/trees/{tree_id}/graph").json()
        assert graph["people"][0]["first_name"] == "Ada"
        assert graph["tree"] == result["tree"]
        assert restarted.get(f"/trees/{tree_id}").json() == result["tree"]
        assert restarted.get("/trees").json()["total"] == 1
        assert restarted.get("/trees?offset=1").json()["items"] == []


def test_invalid_import_does_not_save_tree(client):
    response = client.post("/trees/import", files={"file": ("bad.ged", b"not GEDCOM")})
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_gedcom"
    assert client.get("/trees").json()["total"] == 0


def test_missing_tree_is_404(client):
    assert client.get(f"/trees/{uuid4()}/graph").status_code == 404


def test_file_limit(client, monkeypatch):
    monkeypatch.setenv("GEDCOM_MAX_BYTES", "10")
    response = client.post("/trees/import", files={"file": ("large.ged", SAMPLE)})
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "file_too_large"


def test_repeated_import_creates_isolated_trees(client):
    first = client.post("/trees/import", files={"file": ("one.ged", SAMPLE)}).json()
    second = client.post("/trees/import", files={"file": ("two.ged", SAMPLE)}).json()
    assert first["tree"]["id"] != second["tree"]["id"]
    assert first["tree"]["root_person_id"] != second["tree"]["root_person_id"]
    graph = client.get(f"/trees/{second['tree']['id']}/graph").json()
    assert all(p["tree_id"] == second["tree"]["id"] for p in graph["people"])
    assert client.get("/trees").json()["total"] == 2
