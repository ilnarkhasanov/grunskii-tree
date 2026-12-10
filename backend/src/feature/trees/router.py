from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query

from feature.trees import service
from feature.trees.schemas import Tree, TreeGraph, TreePage

router = APIRouter(prefix="/trees", tags=["Trees"])


@router.get("", response_model=TreePage, operation_id="listTrees")
def list_trees(
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TreePage:
    return service.list_trees(limit, offset)


@router.get("/{tree_id}", response_model=Tree, operation_id="getTree")
def get_tree(tree_id: UUID) -> Tree:
    return get_graph(tree_id).tree


@router.get("/{tree_id}/graph", response_model=TreeGraph, operation_id="getTreeGraph")
def get_graph(tree_id: UUID) -> TreeGraph:
    try:
        return service.get_graph(tree_id)
    except service.TreeNotFound as exc:
        raise HTTPException(404, detail={"code": "tree_not_found", "message": str(exc)}) from exc
