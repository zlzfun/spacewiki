from typing import Annotated

from fastapi import APIRouter, Depends, Response

from app.api.deps import DbDep, require_kb_role
from app.export.exporter import build_export_zip
from app.models import KbRole

router = APIRouter(prefix="/api/kb/{kb_id}", tags=["export"])


@router.get("/export")
async def export_kb(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> Response:
    kb, _ = ctx
    data = await build_export_zip(db, kb.id)
    filename = f"{kb.name or 'wiki'}-{kb.id}.zip"
    return Response(
        content=data,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
