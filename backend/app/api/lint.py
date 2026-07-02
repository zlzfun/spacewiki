"""维护 lint:结构性体检(不依赖 LLM),对应 karpathy 的 lint 操作。

检测:断链(指向不存在页面的 [[wikilink]])、孤儿页(无入链的内容页)、
陈旧页(久未更新)、单薄页(正文过短)。只读操作,reader 即可运行。
"""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.api.deps import DbDep, require_kb_role
from app.ingest.slug import extract_wikilinks
from app.models import KbRole, PageLink, PageType, WikiPage
from app.schemas.lint import BrokenLink, LintPageRef, LintReport, StalePage

router = APIRouter(prefix="/api/kb/{kb_id}", tags=["lint"])

# 结构/自动生成的页面,不参与孤儿/单薄/陈旧判定
_AUTO_TYPES = {PageType.index, PageType.log, PageType.overview}
_STALE_DAYS = 30
_THIN_CHARS = 200


@router.get("/lint", response_model=LintReport)
async def lint_kb(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> LintReport:
    kb, _ = ctx
    rows = await db.execute(select(WikiPage).where(WikiPage.kb_id == kb.id))
    pages = list(rows.scalars())
    existing_slugs = {p.slug for p in pages}

    # 入链集合(有反向链接的页面 id)
    link_rows = await db.execute(
        select(PageLink.to_page_id).where(PageLink.kb_id == kb.id)
    )
    linked_to = {tid for (tid,) in link_rows.all()}

    now = datetime.now(UTC)
    broken: list[BrokenLink] = []
    orphans: list[LintPageRef] = []
    stale: list[StalePage] = []
    thin: list[LintPageRef] = []

    for p in pages:
        # 断链:正文里的 [[目标]] slug 不在本库
        for target in extract_wikilinks(p.content):
            if target not in existing_slugs:
                broken.append(
                    BrokenLink(from_slug=p.slug, from_title=p.title, target=target)
                )

        if p.type in _AUTO_TYPES:
            continue

        ref = LintPageRef(slug=p.slug, title=p.title, type=p.type)

        # 孤儿页:内容页却无任何入链
        if p.id not in linked_to:
            orphans.append(ref)

        # 单薄页:正文过短
        if len(p.content.strip()) < _THIN_CHARS:
            thin.append(ref)

        # 陈旧页:久未更新
        updated = p.updated_at
        if updated.tzinfo is None:
            updated = updated.replace(tzinfo=UTC)
        days = (now - updated).days
        if days >= _STALE_DAYS:
            stale.append(
                StalePage(
                    slug=p.slug,
                    title=p.title,
                    type=p.type,
                    updated_at=p.updated_at,
                    days=days,
                )
            )

    return LintReport(
        page_count=len(pages),
        broken_links=broken,
        orphans=orphans,
        stale=stale,
        thin=thin,
    )
