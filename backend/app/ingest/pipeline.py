"""摄入 pipeline:提取 → 分析 → 生成 → 事务性应用。

流程遵循两步链式推理(analyze→generate),由后端直接编排 LLM。
apply_generated_pages 与 LLM 解耦,可用 stub client 离线测试。
"""

from __future__ import annotations

import asyncio
import json
import re
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ingest.extractors import extract_text
from app.ingest.wiki_ops import (
    append_log,
    rebuild_links,
    refresh_index,
    upsert_page,
)
from app.llm.client import UnifiedLLMClient
from app.llm.prompts import (
    analyze_system,
    build_analyze_user,
    build_generate_user,
    generate_system,
)
from app.llm.resolver import get_llm_client
from app.models import (
    KnowledgeBase,
    PageType,
    Source,
    SourceStatus,
    WikiPage,
)
from app.retrieval.search import retrieve_relevant
from app.storage import extracted_key as extracted_key_for
from app.storage import get_storage

_MAX_SOURCE_CHARS = 12000
_MAX_PAGES = 40
_JSON_FENCE = re.compile(r"```(?:json)?\s*(.*?)```", re.DOTALL)


def extract_json(text: str) -> dict:
    """从 LLM 输出中稳健地解析 JSON(容忍 ``` 代码围栏与前后噪声)。"""
    text = text.strip()
    m = _JSON_FENCE.search(text)
    if m:
        text = m.group(1).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            return json.loads(text[start : end + 1])
        raise


_PAGE_TYPES = {t.value for t in PageType}


async def apply_generated_pages(
    db: AsyncSession,
    client: UnifiedLLMClient | None,
    kb_id: uuid.UUID,
    pages: list[dict],
    source_id: uuid.UUID | None,
) -> list[WikiPage]:
    """把生成的页面列表事务性写入(不 commit)。返回受影响页面。"""
    affected: list[WikiPage] = []
    for spec in pages[:_MAX_PAGES]:
        slug = (spec.get("slug") or "").strip()
        title = (spec.get("title") or slug or "untitled").strip()
        content = spec.get("content") or ""
        raw_type = (spec.get("type") or "concept").strip()
        page_type = PageType(raw_type) if raw_type in _PAGE_TYPES else PageType.concept
        page = await upsert_page(
            db,
            client,
            kb_id,
            slug=slug or title,
            title=title,
            page_type=page_type,
            content=content,
            source_id=source_id,
        )
        affected.append(page)

    # 全部 upsert 完成后再重建链接(此时目标页已存在)
    for page in affected:
        await rebuild_links(db, kb_id, page)

    await refresh_index(db, kb_id)
    return affected


async def _load_source_text(source: Source) -> str:
    """从对象存储取原始字节并提取纯文本(提取文本是可重建缓存)。"""
    from app.models import Blob

    storage = get_storage()
    # 直接由 raw blob 重新提取(缓存策略:extracted 可能已过期清理)
    from app.core.db import async_session_maker

    async with async_session_maker() as db:
        blob = await db.get(Blob, source.sha256)
    if blob is None:
        raise RuntimeError("原始文件 blob 缺失,无法提取")
    data = await storage.get(blob.storage_key)
    text = await asyncio.to_thread(
        extract_text, data, source.original_name, source.mime
    )
    return text


async def run_ingest(db: AsyncSession, source_id: uuid.UUID) -> None:
    """摄入单个源(由队列 worker 串行调用)。整个过程单事务提交。"""
    source = await db.get(Source, source_id)
    if source is None:
        return
    kb = await db.get(KnowledgeBase, source.kb_id)
    if kb is None:
        return

    try:
        text = await _load_source_text(source)
        text_trunc = text[:_MAX_SOURCE_CHARS]

        # 缓存提取文本
        storage = get_storage()
        ekey = extracted_key_for(kb.id, source.sha256)
        await storage.put(ekey, text.encode("utf-8"), "text/plain")
        source.extracted_key = ekey
        source.status = SourceStatus.extracted

        client = await get_llm_client(db, kb)

        # 检索相关现有页面
        related_pages = await retrieve_relevant(
            db, client, kb.id, f"{source.original_name}\n{text_trunc[:500]}", limit=6
        )
        related_meta = [
            {
                "slug": p.slug,
                "title": p.title,
                "summary": p.content[:160].replace("\n", " "),
            }
            for p in related_pages
        ]

        # 分析步(注入本库自定义 schema 约定)
        analysis = await client.chat(
            [
                {"role": "system", "content": analyze_system(kb.schema_config)},
                {
                    "role": "user",
                    "content": build_analyze_user(
                        source.original_name, text_trunc, related_meta
                    ),
                },
            ],
            json_mode=True,
        )

        # 载入分析指认的相关页 + 已检索页的完整内容
        analysis_obj = _safe_json(analysis)
        relevant_slugs = set(analysis_obj.get("relevant_slugs", [])) | {
            p.slug for p in related_pages
        }
        existing_full = await _load_pages_full(db, kb.id, relevant_slugs)

        # 生成步
        generated = await client.chat(
            [
                {"role": "system", "content": generate_system(kb.schema_config)},
                {
                    "role": "user",
                    "content": build_generate_user(
                        source.original_name, text_trunc, analysis, existing_full
                    ),
                },
            ],
            json_mode=True,
        )
        gen_obj = extract_json(generated)
        pages = gen_obj.get("pages", [])

        await apply_generated_pages(db, client, kb.id, pages, source.id)
        await append_log(
            db, kb.id, f"摄入《{source.original_name}》,更新 {len(pages)} 个页面"
        )
        source.status = SourceStatus.ingested
        source.error = None
        await db.commit()
    except Exception as exc:  # noqa: BLE001
        await db.rollback()
        source = await db.get(Source, source_id)
        if source:
            source.status = SourceStatus.failed
            source.error = str(exc)[:2000]
            await db.commit()
        raise


def _safe_json(text: str) -> dict:
    try:
        return extract_json(text)
    except Exception:  # noqa: BLE001
        return {}


async def _load_pages_full(
    db: AsyncSession, kb_id: uuid.UUID, slugs: set[str]
) -> list[dict]:
    if not slugs:
        return []
    rows = await db.execute(
        select(WikiPage).where(
            WikiPage.kb_id == kb_id, WikiPage.slug.in_(slugs)
        )
    )
    return [
        {"slug": p.slug, "title": p.title, "type": p.type.value, "content": p.content}
        for p in rows.scalars()
    ]
