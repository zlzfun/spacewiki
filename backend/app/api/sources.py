import hashlib
import logging
import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbDep, require_kb_role
from app.ingest.blob_service import release_blob, store_blob
from app.ingest.fetch import fetch_url
from app.ingest.worker import enqueue_ingest
from app.models import IngestJob, KbRole, Source, SourceKind, SourceStatus
from app.schemas.source import IngestAccepted, SourceOut, UrlIngest

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/kb/{kb_id}/sources", tags=["sources"])


async def _find_existing_source(db, kb_id: uuid.UUID, sha256: str) -> Source | None:
    rows = await db.execute(
        select(Source).where(Source.kb_id == kb_id, Source.sha256 == sha256)
    )
    return rows.scalars().first()


async def _create_source_and_enqueue(
    db, kb, uploader, data: bytes, *, kind: SourceKind,
    original_name: str, url: str | None, ext: str, mime: str | None,
) -> IngestAccepted:
    """去重存储 blob → 建 Source → 建 IngestJob → 入队。单事务提交。"""
    blob, sha256 = await store_blob(db, kb, uploader, data, ext, mime)
    physically_deduped = blob.ref_count > 1

    source = Source(
        kb_id=kb.id,
        uploader_id=uploader.id,
        kind=kind,
        original_name=original_name,
        url=url,
        mime=mime,
        sha256=sha256,
        status=SourceStatus.pending,
    )
    db.add(source)
    await db.flush()
    job = IngestJob(kb_id=kb.id, source_id=source.id)
    db.add(job)
    await db.commit()
    await db.refresh(source)
    await db.refresh(job)

    try:
        await enqueue_ingest(job.id, source.id)
    except Exception as exc:  # noqa: BLE001  Redis 不可用时任务仍持久化为 queued
        logger.warning("入队失败(任务已持久化,可后续重试): %s", exc)

    return IngestAccepted(
        source_id=source.id, job_id=job.id, deduplicated=physically_deduped
    )


@router.post("/file", response_model=IngestAccepted, status_code=status.HTTP_202_ACCEPTED)
async def upload_file(
    file: UploadFile,
    db: DbDep,
    user: CurrentUser,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.editor))],
) -> IngestAccepted:
    kb, _ = ctx
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="空文件")
    sha256 = hashlib.sha256(data).hexdigest()

    # kb 内已有同源 → 直接去重返回,不重复摄入、不动 blob 计数
    if (dup := await _find_existing_source(db, kb.id, sha256)) is not None:
        return IngestAccepted(source_id=dup.id, deduplicated=True)

    ext = Path(file.filename or "").suffix.lstrip(".")
    return await _create_source_and_enqueue(
        db, kb, user, data,
        kind=SourceKind.file,
        original_name=file.filename or sha256,
        url=None, ext=ext, mime=file.content_type,
    )


@router.post("/url", response_model=IngestAccepted, status_code=status.HTTP_202_ACCEPTED)
async def ingest_url(
    payload: UrlIngest,
    db: DbDep,
    user: CurrentUser,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.editor))],
) -> IngestAccepted:
    kb, _ = ctx
    try:
        html_bytes, _text = await fetch_url(payload.url)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"抓取失败: {exc}") from exc
    if not html_bytes:
        raise HTTPException(status_code=400, detail="网页内容为空")

    sha256 = hashlib.sha256(html_bytes).hexdigest()
    if (dup := await _find_existing_source(db, kb.id, sha256)) is not None:
        return IngestAccepted(source_id=dup.id, deduplicated=True)

    return await _create_source_and_enqueue(
        db, kb, user, html_bytes,
        kind=SourceKind.url,
        original_name=payload.url, url=payload.url,
        ext="html", mime="text/html",
    )


@router.get("", response_model=list[SourceOut])
async def list_sources(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> list[Source]:
    kb, _ = ctx
    rows = await db.execute(
        select(Source).where(Source.kb_id == kb.id).order_by(Source.created_at.desc())
    )
    return list(rows.scalars())


@router.get("/{source_id}", response_model=SourceOut)
async def get_source(
    source_id: uuid.UUID,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> Source:
    kb, _ = ctx
    source = await db.get(Source, source_id)
    if source is None or source.kb_id != kb.id:
        raise HTTPException(status_code=404, detail="源不存在")
    return source


@router.delete("/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_source(
    source_id: uuid.UUID,
    db: DbDep,
    user: CurrentUser,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.editor))],
) -> None:
    kb, _ = ctx
    source = await db.get(Source, source_id)
    if source is None or source.kb_id != kb.id:
        raise HTTPException(status_code=404, detail="源不存在")
    await release_blob(db, source.sha256)
    await db.delete(source)
    await db.commit()
