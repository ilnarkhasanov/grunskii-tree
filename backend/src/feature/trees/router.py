from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from api.contract import not_implemented
from feature.trees.schemas import Tree, TreeCreate, TreeGraph, TreePage, TreeUpdate

router = APIRouter(prefix="/trees", tags=["Trees"])


@router.get("", response_model=TreePage, operation_id="listTrees")
def list_trees(
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TreePage:
    not_implemented()


@router.post("", response_model=Tree, status_code=201, operation_id="createTree")
def create_tree(body: TreeCreate) -> Tree:
    not_implemented()


@router.get("/{tree_id}", response_model=Tree, operation_id="getTree")
def get_tree(tree_id: UUID) -> Tree:
    not_implemented()


@router.patch("/{tree_id}", response_model=Tree, operation_id="updateTree")
def update_tree(tree_id: UUID, body: TreeUpdate) -> Tree:
    not_implemented()


@router.get("/{tree_id}/graph", response_model=TreeGraph, operation_id="getTreeGraph")
def get_graph(tree_id: UUID) -> TreeGraph:
    not_implemented()
