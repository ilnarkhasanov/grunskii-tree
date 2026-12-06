from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Response

from api.contract import not_implemented
from feature.people.schemas import Person, PersonCreate, PersonPage, PersonUpdate

router = APIRouter(prefix="/trees/{tree_id}/people", tags=["People"])


@router.get("", response_model=PersonPage, operation_id="listPeople")
def list_people(
    tree_id: UUID,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PersonPage:
    not_implemented()


@router.post("", response_model=Person, status_code=201, operation_id="createPerson")
def create_person(tree_id: UUID, body: PersonCreate) -> Person:
    not_implemented()


@router.get("/{person_id}", response_model=Person, operation_id="getPerson")
def get_person(tree_id: UUID, person_id: UUID) -> Person:
    not_implemented()


@router.patch("/{person_id}", response_model=Person, operation_id="updatePerson")
def update_person(tree_id: UUID, person_id: UUID, body: PersonUpdate) -> Person:
    not_implemented()


@router.delete(
    "/{person_id}",
    status_code=204,
    response_class=Response,
    operation_id="deletePerson",
)
def delete_person(tree_id: UUID, person_id: UUID) -> Response:
    not_implemented()
