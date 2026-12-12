import os
from collections.abc import Iterator
from contextlib import contextmanager

import psycopg

from db.migrations import MIGRATIONS


@contextmanager
def connect() -> Iterator[psycopg.Connection]:
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL must be set to a PostgreSQL connection URL.")
    with psycopg.connect(url) as connection:
        with connection.transaction():
            # Serialize schema initialization across application workers.
            connection.execute("SELECT pg_advisory_xact_lock(724198301)")
            connection.execute(
                "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)"
            )
            version = connection.execute(
                "SELECT COALESCE(MAX(version), 0) FROM schema_migrations"
            ).fetchone()[0]
            if version > len(MIGRATIONS):
                raise RuntimeError("Database schema is newer than this application.")
            for index in range(version, len(MIGRATIONS)):
                connection.execute(MIGRATIONS[index])
                connection.execute(
                    "INSERT INTO schema_migrations (version) VALUES (%s)", (index + 1,)
                )
        yield connection
