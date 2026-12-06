from uuid import UUID

from fastapi import APIRouter, Response

from api.contract import not_implemented
from feature.relationships.schemas import (
    Relationship,
    RelationshipCreate,
    RelationshipList,
)

router = APIRouter(prefix="/trees/{tree_id}/relationships", tags=["Relationships"])


@router.get("", response_model=RelationshipList, operation_id="listRelationships")
def list_relationships(tree_id: UUID) -> RelationshipList:
    not_implemented()


@router.post(
    "", response_model=Relationship, status_code=201, operation_id="createRelationship"
)
def create_relationship(tree_id: UUID, body: RelationshipCreate) -> Relationship:
    not_implemented()


@router.put(
    "/{relationship_id}",
    response_model=Relationship,
    operation_id="replaceRelationship",
)
def replace_relationship(
    tree_id: UUID, relationship_id: UUID, body: RelationshipCreate
) -> Relationship:
    not_implemented()


@router.delete(
    "/{relationship_id}",
    status_code=204,
    response_class=Response,
    operation_id="deleteRelationship",
)
def delete_relationship(tree_id: UUID, relationship_id: UUID) -> Response:
    not_implemented()
