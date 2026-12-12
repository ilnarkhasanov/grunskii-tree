from uuid import UUID

import psycopg

from feature.trees.schemas import TreeGraph


def insert(connection: psycopg.Connection, graph: TreeGraph) -> None:
    connection.execute(
        "INSERT INTO trees (id, graph) VALUES (%s, %s)",
        (str(graph.tree.id), graph.model_dump_json()),
    )


def get(connection: psycopg.Connection, tree_id: UUID) -> TreeGraph | None:
    row = connection.execute("SELECT graph FROM trees WHERE id = %s", (str(tree_id),)).fetchone()
    return TreeGraph.model_validate_json(row[0]) if row else None


def page(connection: psycopg.Connection, limit: int, offset: int) -> tuple[list[TreeGraph], int]:
    total = connection.execute("SELECT count(*) FROM trees").fetchone()[0]
    rows = connection.execute(
        "SELECT graph FROM trees ORDER BY sequence LIMIT %s OFFSET %s",
        (limit, offset),
    ).fetchall()
    return [TreeGraph.model_validate_json(row[0]) for row in rows], total
