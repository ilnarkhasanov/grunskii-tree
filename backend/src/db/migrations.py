"""Versioned migrations, applied transactionally by the connection manager."""

MIGRATIONS = (
    # Version 1: immutable imported graph snapshots; future editing can normalize these.
    "CREATE TABLE trees (id UUID PRIMARY KEY, graph TEXT NOT NULL, "
    "sequence BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE)",
)
