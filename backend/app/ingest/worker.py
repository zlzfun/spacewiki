"""arq 摄入队列 worker。

max_jobs=1 → 全局串行处理,保证同一时刻不会有并发 LLM 写入,
满足“摄入串行、无并发写冲突”的要求。队列持久化在 Redis,存活于重启。
"""

from __future__ import annotations

import uuid

from arq import create_pool
from arq.connections import RedisSettings

from app.core.config import settings
from app.core.db import async_session_maker
from app.ingest.pipeline import run_ingest
from app.models import IngestJob, JobState


async def ingest_source_task(ctx: dict, job_id: str, source_id: str) -> None:
    jid = uuid.UUID(job_id)
    sid = uuid.UUID(source_id)

    async with async_session_maker() as db:
        job = await db.get(IngestJob, jid)
        if job:
            job.state = JobState.running
            await db.commit()

    try:
        async with async_session_maker() as db:
            await run_ingest(db, sid)
        state, err = JobState.done, None
    except Exception as exc:  # noqa: BLE001
        state, err = JobState.failed, str(exc)[:2000]

    async with async_session_maker() as db:
        job = await db.get(IngestJob, jid)
        if job:
            job.state = state
            job.error = err
            await db.commit()

    if state == JobState.failed:
        raise RuntimeError(err)


def _redis_settings() -> RedisSettings:
    return RedisSettings.from_dsn(settings.redis_url)


async def enqueue_ingest(job_id: uuid.UUID, source_id: uuid.UUID) -> None:
    pool = await create_pool(_redis_settings())
    try:
        await pool.enqueue_job("ingest_source_task", str(job_id), str(source_id))
    finally:
        await pool.close()


class WorkerSettings:
    redis_settings = _redis_settings()
    functions = [ingest_source_task]
    max_jobs = 1  # 全局串行
    job_timeout = 600
