"""Blob 去重与配额:全局 SHA256 单实例存储 + 引用计数,按用户/库统计配额。"""

from __future__ import annotations

import hashlib

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Blob, KnowledgeBase, User
from app.storage import get_storage
from app.storage.base import raw_key


class QuotaExceeded(HTTPException):
    def __init__(self) -> None:
        super().__init__(status_code=413, detail="超出存储配额,请清理或升级")


async def store_blob(
    db: AsyncSession,
    kb: KnowledgeBase,
    uploader: User,
    data: bytes,
    ext: str,
    mime: str | None,
) -> tuple[Blob, str]:
    """存储去重后的物理对象,返回 (Blob, sha256)。仅新建 blob 时计入配额。"""
    sha256 = hashlib.sha256(data).hexdigest()
    size = len(data)
    blob = await db.get(Blob, sha256)

    if blob is None:
        # 新物理对象 → 校验配额(去重命中则不占新增空间,不计配额)
        if uploader.storage_used + size > uploader.storage_quota:
            raise QuotaExceeded()
        key = raw_key(kb.id, sha256, ext)
        await get_storage().put(key, data, mime)
        blob = Blob(sha256=sha256, storage_key=key, size=size, mime=mime, ref_count=0)
        db.add(blob)
        uploader.storage_used += size
        kb.storage_used += size

    blob.ref_count += 1
    await db.flush()
    return blob, sha256


async def release_blob(db: AsyncSession, sha256: str) -> None:
    """递减引用计数;归零则删除物理对象。"""
    blob = await db.get(Blob, sha256)
    if blob is None:
        return
    blob.ref_count -= 1
    if blob.ref_count <= 0:
        await get_storage().delete(blob.storage_key)
        await db.delete(blob)
    await db.flush()
