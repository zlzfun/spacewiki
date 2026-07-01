"""检索层:pgvector 语义检索 + 关键词检索(ILIKE,对中文友好),合并去重。

关键词用 ILIKE 子串匹配以兼容中文(tsvector 'simple' 配置无法很好切分中文);
如需更强关键词能力可后续接入 pg_jieba/zhparser。
"""

from __future__ import annotations

import uuid

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.llm.client import UnifiedLLMClient
from app.models import WikiPage


async def semantic_search(
    db: AsyncSession,
    kb_id: uuid.UUID,
    embedding: list[float],
    limit: int = 8,
) -> list[WikiPage]:
    stmt = (
        select(WikiPage)
        .where(WikiPage.kb_id == kb_id, WikiPage.embedding.is_not(None))
        .order_by(WikiPage.embedding.cosine_distance(embedding))
        .limit(limit)
    )
    rows = await db.execute(stmt)
    return list(rows.scalars())


async def keyword_search(
    db: AsyncSession,
    kb_id: uuid.UUID,
    query: str,
    limit: int = 8,
) -> list[WikiPage]:
    pattern = f"%{query.strip()}%"
    stmt = (
        select(WikiPage)
        .where(
            WikiPage.kb_id == kb_id,
            or_(
                WikiPage.title.ilike(pattern),
                WikiPage.content.ilike(pattern),
            ),
        )
        .limit(limit)
    )
    rows = await db.execute(stmt)
    return list(rows.scalars())


async def retrieve_relevant(
    db: AsyncSession,
    client: UnifiedLLMClient,
    kb_id: uuid.UUID,
    query: str,
    limit: int = 8,
) -> list[WikiPage]:
    """嵌入查询做语义检索,并叠加关键词检索,按顺序合并去重。"""
    results: list[WikiPage] = []
    seen: set[uuid.UUID] = set()

    try:
        query_vec = await client.embed_one(query)
        for page in await semantic_search(db, kb_id, query_vec, limit):
            if page.id not in seen:
                seen.add(page.id)
                results.append(page)
    except Exception:  # noqa: BLE001  嵌入失败时降级为纯关键词
        pass

    for page in await keyword_search(db, kb_id, query, limit):
        if page.id not in seen:
            seen.add(page.id)
            results.append(page)

    return results[:limit]
