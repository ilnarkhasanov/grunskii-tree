import os
from pathlib import PurePosixPath
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, HTTPException, Response, UploadFile
from starlette.concurrency import run_in_threadpool

from api.contract import not_implemented
from api.schemas import ErrorResponse
from feature.gedcom.schemas import GedcomImport
from feature.gedcom.service import InvalidGedcom, import_file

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
    limit = int(os.environ.get("GEDCOM_MAX_BYTES", "10485760"))
    if limit <= 0:
        raise RuntimeError("GEDCOM_MAX_BYTES must be positive.")
    try:
        data = await file.read(limit + 1)
    finally:
        await file.close()
    if len(data) > limit:
        raise HTTPException(
            413,
            detail={
                "code": "file_too_large",
                "message": "GEDCOM file exceeds the upload limit.",
            },
        )
    title = PurePosixPath((file.filename or "Imported tree").replace("\\", "/")).stem
    try:
        return await run_in_threadpool(import_file, data, title.strip()[:200] or "Imported tree")
    except InvalidGedcom as exc:
        raise HTTPException(400, detail={"code": "invalid_gedcom", "message": str(exc)}) from exc


@router.get(
    "/trees/{tree_id}/export",
    response_class=Response,
    operation_id="exportGedcom",
    responses={
        200: {
            "content": {
                "application/octet-stream": {"schema": {"type": "string", "format": "binary"}}
            },
            "headers": {"Content-Disposition": {"schema": {"type": "string"}}},
        }
    },
)
def export_gedcom(tree_id: UUID) -> Response:
    not_implemented()
