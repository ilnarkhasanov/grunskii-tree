import sqlite3
from uuid import UUID

from feature.trees.schemas import TreeGraph


def insert(connection: sqlite3.Connection, graph: TreeGraph) -> None:
    connection.execute(
        "INSERT INTO trees (id, graph) VALUES (?, ?)",
        (str(graph.tree.id), graph.model_dump_json()),
    )


def get(connection: sqlite3.Connection, tree_id: UUID) -> TreeGraph | None:
    row = connection.execute("SELECT graph FROM trees WHERE id = ?", (str(tree_id),)).fetchone()
    return TreeGraph.model_validate_json(row[0]) if row else None


def page(connection: sqlite3.Connection, limit: int, offset: int) -> tuple[list[TreeGraph], int]:
    total = connection.execute("SELECT count(*) FROM trees").fetchone()[0]
    rows = connection.execute(
        "SELECT graph FROM trees ORDER BY rowid LIMIT ? OFFSET ?",
        (limit, offset),
    ).fetchall()
    return [TreeGraph.model_validate_json(row[0]) for row in rows], total
