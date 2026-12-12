import calendar
from typing import Literal, Self
from uuid import UUID

from pydantic import Field, HttpUrl, model_validator
from pydantic.json_schema import SkipJsonSchema

from api.schemas import Pagination, PatchSchema, Schema

DateQualifier = Literal["exact", "about", "before", "after"]
Sex = Literal["male", "female", "unknown"]


class PartialDate(Schema):
    """Unknown date is null on the person. No synthetic day/month values."""

    year: int = Field(ge=1, le=9999)
    month: int | None = Field(default=None, ge=1, le=12)
    day: int | None = Field(default=None, ge=1, le=31)
    qualifier: DateQualifier = "exact"
    original_text: str | None = Field(
        default=None,
        max_length=200,
        description="Original GEDCOM date, retained for import/export fidelity.",
    )

    @model_validator(mode="after")
    def validate_calendar(self) -> Self:
        if self.day is not None:
            if self.month is None:
                raise ValueError("A day requires a month")
            if self.day > calendar.monthrange(self.year, self.month)[1]:
                raise ValueError("Invalid calendar date")
        return self


class PersonCreate(Schema):
    first_name: str = Field(default="", max_length=200)
    last_name: str = Field(default="", max_length=200)
    patronymic: str = Field(default="", max_length=200)
    sex: Sex = "unknown"
    birth_date: PartialDate | None = None
    death_date: PartialDate | None = None
    life_status: Literal["unknown", "living", "deceased"] = "unknown"
    biography: str = Field(default="", max_length=100000)
    notes: str = Field(default="", max_length=100000)
    photo_url: HttpUrl | None = Field(
        default=None,
        description="URL only; binary media upload is outside this contract.",
    )


class PersonUpdate(PatchSchema):
    first_name: str | SkipJsonSchema[None] = Field(default=None, max_length=200)
    last_name: str | SkipJsonSchema[None] = Field(default=None, max_length=200)
    patronymic: str | SkipJsonSchema[None] = Field(default=None, max_length=200)
    sex: Sex = "unknown"
    birth_date: PartialDate | None = Field(default=None, json_schema_extra={"x-clearable": True})
    death_date: PartialDate | None = Field(default=None, json_schema_extra={"x-clearable": True})
    life_status: Literal["unknown", "living", "deceased"] | SkipJsonSchema[None] = None
    biography: str | SkipJsonSchema[None] = Field(default=None, max_length=100000)
    notes: str | SkipJsonSchema[None] = Field(default=None, max_length=100000)
    photo_url: HttpUrl | None = Field(default=None, json_schema_extra={"x-clearable": True})


class Person(PersonCreate):
    id: UUID
    tree_id: UUID


class PersonPage(Pagination):
    items: list[Person]
