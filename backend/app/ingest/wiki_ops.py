"""Wiki 页面的事务性操作:upsert、链接重建、溯源、index/log 刷新。

这些函数只 add/flush,不 commit —— 由 pipeline 在单个事务里统一提交,
保证“一个源触及多页面”的一致性。
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ingest.slug import extract_wikilinks, slugify
from app.llm.client import UnifiedLLMClient
from app.models import (
    PageLink,
    PageRevision,
    PageSource,
    PageType,
    RevisionAuthorKind,
    WikiPage,
)


async def get_page(db: AsyncSession, kb_id: uuid.UUID, slug: str) -> WikiPage | None:
    row = await db.execute(
        select(WikiPage).where(WikiPage.kb_id == kb_id, WikiPage.slug == slug)
    )
    return row.scalar_one_or_none()


def _first_line_summary(content: str, limit: int = 120) -> str:
    for line in content.splitlines():
        stripped = line.lstrip("#").strip()
        if stripped:
            return stripped[:limit]
    return ""


async def _maybe_embed(client: UnifiedLLMClient | None, text: str) -> list[float] | None:
    if client is None:
        return None
    try:
        return await client.embed_one(text)
    except Exception:  # noqa: BLE001  嵌入失败不阻断摄入
        return None


async def upsert_page(
    db: AsyncSession,
    client: UnifiedLLMClient | None,
    kb_id: uuid.UUID,
    *,
    slug: str,
    title: str,
    page_type: PageType,
    content: str,
    source_id: uuid.UUID | None = None,
    author_kind: RevisionAuthorKind = RevisionAuthorKind.llm,
    author_user_id: uuid.UUID | None = None,
    embed: bool = True,
) -> WikiPage:
    slug = slugify(slug or title)
    page = await get_page(db, kb_id, slug)
    changed = True
    if page is None:
        page = WikiPage(
            kb_id=kb_id, slug=slug, title=title, type=page_type, content=content
        )
        db.add(page)
    else:
        changed = page.content != content
        page.title = title
        page.type = page_type
        page.content = content

    if changed and embed:
        page.embedding = await _maybe_embed(client, f"{title}\n{content}")

    await db.flush()  # 拿到 page.id

    if changed:
        db.add(
            PageRevision(
                page_id=page.id,
                content=content,
                author_kind=author_kind,
                author_user_id=author_user_id,
                triggered_by_source_id=source_id,
            )
        )

    if source_id is not None:
        exists = await db.execute(
            select(PageSource).where(
                PageSource.page_id == page.id, PageSource.source_id == source_id
            )
        )
        if exists.scalar_one_or_none() is None:
            db.add(PageSource(page_id=page.id, source_id=source_id))

    return page


async def rebuild_links(db: AsyncSession, kb_id: uuid.UUID, page: WikiPage) -> None:
    """按页面正文中的 [[wikilink]] 重建 page_links(仅链接到已存在页面)。"""
    await db.execute(delete(PageLink).where(PageLink.from_page_id == page.id))
    target_slugs = extract_wikilinks(page.content)
    if not target_slugs:
        return
    rows = await db.execute(
        select(WikiPage.id, WikiPage.slug).where(
            WikiPage.kb_id == kb_id, WikiPage.slug.in_(target_slugs)
        )
    )
    for to_id, to_slug in rows.all():
        if to_id == page.id:
            continue  # 跳过自链接
        db.add(PageLink(kb_id=kb_id, from_page_id=page.id, to_page_id=to_id))


async def append_log(
    db: AsyncSession, kb_id: uuid.UUID, message: str
) -> WikiPage:
    """向 log 页追加一条带时间戳的记录(结构化前缀,便于解析)。"""
    ts = datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S")
    line = f"- [{ts}] {message}"
    page = await get_page(db, kb_id, "log")
    if page is None:
        page = WikiPage(
            kb_id=kb_id,
            slug="log",
            title="操作日志",
            type=PageType.log,
            content=f"# 操作日志\n\n{line}",
        )
        db.add(page)
    else:
        page.content = f"{page.content}\n{line}"
    await db.flush()
    return page


async def refresh_index(db: AsyncSession, kb_id: uuid.UUID) -> WikiPage:
    """重建 index 页:按类型分组列出所有内容页及一行摘要。"""
    rows = await db.execute(
        select(WikiPage)
        .where(
            WikiPage.kb_id == kb_id,
            WikiPage.type.notin_([PageType.index, PageType.log, PageType.overview]),
        )
        .order_by(WikiPage.type, WikiPage.title)
    )
    pages = list(rows.scalars())
    by_type: dict[PageType, list[WikiPage]] = {}
    for p in pages:
        by_type.setdefault(p.type, []).append(p)

    lines = ["# 索引", ""]
    labels = {
        PageType.entity: "实体",
        PageType.concept: "概念",
        PageType.source: "来源",
    }
    for ptype, items in by_type.items():
        lines.append(f"## {labels.get(ptype, ptype.value)}")
        for p in items:
            summary = _first_line_summary(p.content)
            lines.append(f"- [[{p.slug}|{p.title}]] — {summary}")
        lines.append("")
    content = "\n".join(lines).strip()

    index = await get_page(db, kb_id, "index")
    if index is None:
        index = WikiPage(
            kb_id=kb_id,
            slug="index",
            title="索引",
            type=PageType.index,
            content=content,
        )
        db.add(index)
    else:
        index.content = content
    await db.flush()
    return index
