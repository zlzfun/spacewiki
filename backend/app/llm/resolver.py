"""解析知识库的有效 LLM 配置:库级覆盖 > 库所有者的用户级默认。"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import decrypt_secret
from app.llm.client import LLMSettings, UnifiedLLMClient
from app.models import KnowledgeBase, LLMConfig


class LLMConfigMissing(Exception):
    pass


async def resolve_llm_config(db: AsyncSession, kb: KnowledgeBase) -> LLMConfig | None:
    # 1) 库级覆盖
    row = await db.execute(select(LLMConfig).where(LLMConfig.kb_id == kb.id))
    cfg = row.scalar_one_or_none()
    if cfg is not None:
        return cfg
    # 2) 库所有者的用户级默认(取最新一条)
    row = await db.execute(
        select(LLMConfig)
        .where(LLMConfig.owner_user_id == kb.owner_id)
        .order_by(LLMConfig.created_at.desc())
    )
    return row.scalars().first()


async def get_llm_client(db: AsyncSession, kb: KnowledgeBase) -> UnifiedLLMClient:
    cfg = await resolve_llm_config(db, kb)
    if cfg is None:
        raise LLMConfigMissing("该知识库未配置 LLM 接口,也没有可用的用户级默认配置")
    return UnifiedLLMClient(
        LLMSettings(
            provider=cfg.provider,
            api_key=decrypt_secret(cfg.api_key_encrypted),
            base_url=cfg.base_url,
            chat_model=cfg.chat_model,
            embedding_model=cfg.embedding_model,
        )
    )
