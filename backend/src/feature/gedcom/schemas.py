from pydantic import Field

from api.schemas import Schema
from feature.trees.schemas import Tree


class ImportWarning(Schema):
    code: str
    message: str
    record_id: str | None = None


class GedcomImport(Schema):
    tree: Tree
    people_count: int = Field(ge=0)
    relationships_count: int = Field(ge=0)
    warnings: list[ImportWarning]
