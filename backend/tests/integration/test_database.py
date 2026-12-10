import pytest

from db.connection import connect


def test_database_url_is_required(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        with connect():
            pass


def test_migrations_are_durable_and_writes_roll_back(database):
    with connect() as connection:
        assert connection.execute("SELECT version FROM schema_migrations").fetchall() == [(1,)]
    with pytest.raises(ValueError):
        with connect() as connection:
            connection.execute(
                "INSERT INTO trees (id, graph) "
                "VALUES ('00000000-0000-0000-0000-000000000001', '{}')"
            )
            raise ValueError("abort")
    with connect() as connection:
        assert connection.execute("SELECT count(*) FROM trees").fetchone()[0] == 0
        assert connection.execute("SELECT count(*) FROM schema_migrations").fetchone()[0] == 1
