import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager

from db.migrations import MIGRATIONS


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(os.environ.get("DATABASE_PATH", "genealogy.sqlite3"))
    try:
        connection.execute("BEGIN IMMEDIATE")
        version = connection.execute("PRAGMA user_version").fetchone()[0]
        if version > len(MIGRATIONS):
            raise RuntimeError("Database schema is newer than this application.")
        for index in range(version, len(MIGRATIONS)):
            connection.execute(MIGRATIONS[index])
            connection.execute(f"PRAGMA user_version = {index + 1}")
        connection.commit()
        yield connection
    finally:
        connection.close()
