from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import DbDep, require_kb_role
from app.ingest.slug import slugify
from app.ingest.wiki_ops import rebuild_links, upsert_page
from app.llm.prompts import QUERY_SYSTEM, build_query_user
from app.llm.resolver import LLMConfigMissing, get_llm_client
from app.models import KbRole, PageType
from app.retrieval.search import retrieve_relevant
from app.schemas.wiki import QueryRequest, QueryResponse

router = APIRouter(prefix="/api/kb/{kb_id}", tags=["query"])


@router.post("/query", response_model=QueryResponse)
async def query(
    payload: QueryRequest,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> QueryResponse:
    kb, _ = ctx
    if not payload.question.strip():
        raise HTTPException(status_code=400, detail="问题不能为空")
    try:
        client = await get_llm_client(db, kb)
    except LLMConfigMissing as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    pages = await retrieve_relevant(db, client, kb.id, payload.question, limit=8)
    page_dicts = [
        {"slug": p.slug, "title": p.title, "content": p.content} for p in pages
    ]
    answer = await client.chat(
        [
            {"role": "system", "content": QUERY_SYSTEM},
            {"role": "user", "content": build_query_user(payload.question, page_dicts)},
        ]
    )
    used_slugs = [p.slug for p in pages]

    # 可选:把高价值问答落为新页面(karpathy 的“查询即知识”)
    if payload.save_as_page:
        title = payload.question.strip()[:120]
        page = await upsert_page(
            db,
            client,
            kb.id,
            slug=slugify("qa-" + title),
            title=f"问答:{title}",
            page_type=PageType.concept,
            content=f"# {title}\n\n{answer}",
        )
        await rebuild_links(db, kb.id, page)
        await db.commit()

    return QueryResponse(answer=answer, source_slugs=used_slugs)
