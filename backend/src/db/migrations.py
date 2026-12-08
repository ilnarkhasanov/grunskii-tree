"""Versioned migrations, applied transactionally by the connection manager."""

MIGRATIONS = (
    # Version 1: immutable imported graph snapshots; future editing can normalize these.
    "CREATE TABLE trees (id TEXT PRIMARY KEY, graph TEXT NOT NULL)",
)
