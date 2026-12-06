"""Shared HTTP contract types; no persistence models."""

from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PatchSchema(Schema):
    @model_validator(mode="before")
    @classmethod
    def validate_patch(cls, value: Any) -> Any:
        if not isinstance(value, dict):
            return value
        if not value:
            raise ValueError("Provide at least one field")
        for name, item in value.items():
            field = cls.model_fields.get(name)
            if (
                field is not None
                and item is None
                and field.json_schema_extra != {"x-clearable": True}
            ):
                raise ValueError(f"{name} cannot be null")
        return value


class ErrorDetail(Schema):
    code: str
    message: str


class ErrorResponse(Schema):
    error: ErrorDetail


class Pagination(Schema):
    total: int = Field(ge=0)
    limit: int = Field(ge=1, le=100)
    offset: int = Field(ge=0)


NonEmptyText = Annotated[str, Field(min_length=1, max_length=200)]
