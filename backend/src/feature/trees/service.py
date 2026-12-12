from uuid import UUID

from db.connection import connect
from feature.trees import repository
from feature.trees.schemas import TreeGraph, TreePage


class TreeNotFound(LookupError):
    pass


def save_graph(graph: TreeGraph) -> None:
    with connect() as connection:
        repository.insert(connection, graph)


def get_graph(tree_id: UUID) -> TreeGraph:
    with connect() as connection:
        graph = repository.get(connection, tree_id)
    if graph is None:
        raise TreeNotFound("Tree not found.")
    return graph


def list_trees(limit: int, offset: int) -> TreePage:
    with connect() as connection:
        connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
        graphs, total = repository.page(connection, limit, offset)
    return TreePage(items=[graph.tree for graph in graphs], total=total, limit=limit, offset=offset)
