from pydantic.json_schema import SkipJsonSchema
from datetime import datetime
from typing import Literal, Self
from uuid import UUID

from pydantic import Field, model_validator

from api.schemas import NonEmptyText, Pagination, PatchSchema, Schema

StoryStatus = Literal["pending", "approved", "rejected"]


class StoryCreate(Schema):
    title: NonEmptyText
    content: str = Field(min_length=1, max_length=200000)
    content_format: Literal["plain_text", "html"]
    person_ids: list[UUID] = Field(
        min_length=1,
        max_length=2,
        description="One or two distinct people belonging to this tree.",
    )

    @model_validator(mode="after")
    def unique_people(self) -> Self:
        if len(set(self.person_ids)) != len(self.person_ids):
            raise ValueError("Story heroes must be distinct")
        return self


class StoryUpdate(PatchSchema):
    title: NonEmptyText | SkipJsonSchema[None] = None
    content: str | SkipJsonSchema[None] = Field(
        default=None, min_length=1, max_length=200000
    )
    content_format: Literal["plain_text", "html"] | SkipJsonSchema[None] = None
    person_ids: list[UUID] | SkipJsonSchema[None] = Field(
        default=None, min_length=1, max_length=2
    )

    @model_validator(mode="after")
    def unique_people(self) -> Self:
        if self.person_ids is not None and len(set(self.person_ids)) != len(
            self.person_ids
        ):
            raise ValueError("Story heroes must be distinct")
        return self


class Story(StoryCreate):
    id: UUID
    tree_id: UUID
    status: StoryStatus
    created_at: datetime
    updated_at: datetime
    rejection_reason: str | None = None


class StoryPage(Pagination):
    items: list[Story]


class ModerationDecision(Schema):
    decision: Literal["approve", "reject"]
    reason: str | None = Field(default=None, min_length=1, max_length=2000)

    @model_validator(mode="after")
    def rejection_requires_reason(self) -> Self:
        if self.decision == "reject" and self.reason is None:
            raise ValueError("A rejection requires a reason")
        if self.decision == "approve" and self.reason is not None:
            raise ValueError("Approval does not accept a rejection reason")
        return self


class StoryFeed(Schema):
    story: Story | None = Field(
        description="Null if there are no unexcluded published stories."
    )
