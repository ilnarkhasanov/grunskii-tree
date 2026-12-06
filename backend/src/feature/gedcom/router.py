from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, Response, UploadFile

from api.contract import not_implemented
from api.schemas import ErrorResponse
from feature.gedcom.schemas import GedcomImport

router = APIRouter(tags=["GEDCOM"])


@router.post(
    "/trees/import",
    response_model=GedcomImport,
    status_code=201,
    operation_id="importGedcom",
    responses={400: {"model": ErrorResponse}, 413: {"model": ErrorResponse}},
)
async def import_gedcom(
    file: Annotated[UploadFile, File()],
) -> GedcomImport:
    not_implemented()


@router.get(
    "/trees/{tree_id}/export",
    response_class=Response,
    operation_id="exportGedcom",
    responses={
        200: {
            "content": {
                "application/octet-stream": {
                    "schema": {"type": "string", "format": "binary"}
                }
            },
            "headers": {"Content-Disposition": {"schema": {"type": "string"}}},
        }
    },
)
def export_gedcom(tree_id: UUID) -> Response:
    not_implemented()
