from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import Field, model_validator

from api.schemas import Schema

Parentage = Literal["biological", "adoptive", "foster", "unknown"]


class ParentChildCreate(Schema):
    kind: Literal["parent_child"]
    parent_id: UUID
    child_id: UUID
    parentage: Parentage = "unknown"

    @model_validator(mode="after")
    def distinct_endpoints(self) -> Self:
        if self.parent_id == self.child_id:
            raise ValueError("A person cannot be their own parent")
        return self


class PartnerCreate(Schema):
    kind: Literal["partner"]
    person_a_id: UUID
    person_b_id: UUID
    partnership: Literal["married", "unmarried", "divorced", "unknown"] = "unknown"

    @model_validator(mode="after")
    def distinct_endpoints(self) -> Self:
        if self.person_a_id == self.person_b_id:
            raise ValueError("Partner endpoints must differ")
        return self


RelationshipCreate = Annotated[ParentChildCreate | PartnerCreate, Field(discriminator="kind")]


class ParentChild(ParentChildCreate):
    id: UUID
    tree_id: UUID


class Partner(PartnerCreate):
    id: UUID
    tree_id: UUID


Relationship = Annotated[ParentChild | Partner, Field(discriminator="kind")]


class RelationshipList(Schema):
    items: list[Relationship]
