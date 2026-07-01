from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import aliased

from app.api.deps import DbDep, require_kb_role
from app.models import KbRole, PageLink, PageSource, WikiPage
from app.schemas.wiki import (
    GraphEdge,
    GraphNode,
    GraphOut,
    PageDetail,
    PageLinkRef,
    PageSummary,
)

router = APIRouter(prefix="/api/kb/{kb_id}/pages", tags=["wiki"])


@router.get("", response_model=list[PageSummary])
async def list_pages(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> list[WikiPage]:
    kb, _ = ctx
    rows = await db.execute(
        select(WikiPage)
        .where(WikiPage.kb_id == kb.id)
        .order_by(WikiPage.type, WikiPage.title)
    )
    return list(rows.scalars())


@router.get("/{slug}", response_model=PageDetail)
async def get_page(
    slug: str,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> PageDetail:
    kb, _ = ctx
    row = await db.execute(
        select(WikiPage).where(WikiPage.kb_id == kb.id, WikiPage.slug == slug)
    )
    page = row.scalar_one_or_none()
    if page is None:
        raise HTTPException(status_code=404, detail="页面不存在")

    # 出链
    target = aliased(WikiPage)
    out_rows = await db.execute(
        select(target.slug, target.title)
        .join(PageLink, PageLink.to_page_id == target.id)
        .where(PageLink.from_page_id == page.id)
    )
    # 反向链接
    origin = aliased(WikiPage)
    back_rows = await db.execute(
        select(origin.slug, origin.title)
        .join(PageLink, PageLink.from_page_id == origin.id)
        .where(PageLink.to_page_id == page.id)
    )
    src_rows = await db.execute(
        select(PageSource.source_id).where(PageSource.page_id == page.id)
    )

    return PageDetail(
        id=page.id,
        slug=page.slug,
        title=page.title,
        type=page.type,
        content=page.content,
        updated_at=page.updated_at,
        links=[PageLinkRef(slug=s, title=t) for s, t in out_rows.all()],
        backlinks=[PageLinkRef(slug=s, title=t) for s, t in back_rows.all()],
        source_ids=[sid for (sid,) in src_rows.all()],
    )


# 图谱视图挂在 kb 根下
graph_router = APIRouter(prefix="/api/kb/{kb_id}", tags=["wiki"])


@graph_router.get("/graph", response_model=GraphOut)
async def get_graph(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> GraphOut:
    kb, _ = ctx
    page_rows = await db.execute(
        select(WikiPage.id, WikiPage.slug, WikiPage.title, WikiPage.type).where(
            WikiPage.kb_id == kb.id
        )
    )
    id_to_slug: dict = {}
    nodes: list[GraphNode] = []
    for pid, slug, title, ptype in page_rows.all():
        id_to_slug[pid] = slug
        nodes.append(GraphNode(slug=slug, title=title, type=ptype))

    link_rows = await db.execute(
        select(PageLink.from_page_id, PageLink.to_page_id).where(
            PageLink.kb_id == kb.id
        )
    )
    edges = [
        GraphEdge(source=id_to_slug[f], target=id_to_slug[t])
        for f, t in link_rows.all()
        if f in id_to_slug and t in id_to_slug
    ]
    return GraphOut(nodes=nodes, edges=edges)
