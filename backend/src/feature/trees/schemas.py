from uuid import UUID

from pydantic.json_schema import SkipJsonSchema

from api.schemas import NonEmptyText, Pagination, PatchSchema, Schema
from feature.people.schemas import Person
from feature.relationships.schemas import Relationship


class TreeCreate(Schema):
    title: NonEmptyText


class TreeUpdate(PatchSchema):
    title: NonEmptyText | SkipJsonSchema[None] = None


class Tree(TreeCreate):
    id: UUID
    session_person_id: UUID


class TreePage(Pagination):
    items: list[Tree]


class TreeGraph(Schema):
    tree: Tree
    people: list[Person]
    relationships: list[Relationship]
