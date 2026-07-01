import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select

from app.api.deps import CurrentUser, DbDep, require_kb_role
from app.core.security import encrypt_secret
from app.models import KbRole, LLMConfig
from app.schemas.llm_config import LLMConfigCreate, LLMConfigOut

router = APIRouter(tags=["llm_config"])


def _to_out(cfg: LLMConfig) -> LLMConfigOut:
    return LLMConfigOut(
        id=cfg.id,
        name=cfg.name,
        provider=cfg.provider,
        base_url=cfg.base_url,
        chat_model=cfg.chat_model,
        embedding_model=cfg.embedding_model,
        has_api_key=bool(cfg.api_key_encrypted),
    )


def _apply(cfg: LLMConfig, payload: LLMConfigCreate) -> None:
    cfg.name = payload.name
    cfg.provider = payload.provider
    cfg.base_url = payload.base_url
    cfg.chat_model = payload.chat_model
    cfg.embedding_model = payload.embedding_model
    cfg.api_key_encrypted = encrypt_secret(payload.api_key)


# --- 用户级默认配置 ---


@router.get("/api/llm-configs", response_model=list[LLMConfigOut])
async def list_user_configs(db: DbDep, user: CurrentUser) -> list[LLMConfigOut]:
    rows = await db.execute(
        select(LLMConfig).where(LLMConfig.owner_user_id == user.id)
    )
    return [_to_out(c) for c in rows.scalars()]


@router.post("/api/llm-configs", response_model=LLMConfigOut, status_code=201)
async def create_user_config(
    payload: LLMConfigCreate, db: DbDep, user: CurrentUser
) -> LLMConfigOut:
    cfg = LLMConfig(owner_user_id=user.id)
    _apply(cfg, payload)
    db.add(cfg)
    await db.commit()
    await db.refresh(cfg)
    return _to_out(cfg)


@router.delete("/api/llm-configs/{config_id}", status_code=204)
async def delete_user_config(
    config_id: uuid.UUID, db: DbDep, user: CurrentUser
) -> None:
    cfg = await db.get(LLMConfig, config_id)
    if cfg is None or cfg.owner_user_id != user.id:
        raise HTTPException(status_code=404, detail="配置不存在")
    await db.delete(cfg)
    await db.commit()


# --- 知识库级覆盖配置(仅 owner) ---


@router.get("/api/kb/{kb_id}/llm-config", response_model=LLMConfigOut | None)
async def get_kb_config(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> LLMConfigOut | None:
    kb, _ = ctx
    rows = await db.execute(select(LLMConfig).where(LLMConfig.kb_id == kb.id))
    cfg = rows.scalar_one_or_none()
    return _to_out(cfg) if cfg else None


@router.put("/api/kb/{kb_id}/llm-config", response_model=LLMConfigOut)
async def set_kb_config(
    payload: LLMConfigCreate,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.owner))],
) -> LLMConfigOut:
    kb, _ = ctx
    rows = await db.execute(select(LLMConfig).where(LLMConfig.kb_id == kb.id))
    cfg = rows.scalar_one_or_none()
    if cfg is None:
        cfg = LLMConfig(kb_id=kb.id)
        db.add(cfg)
    _apply(cfg, payload)
    await db.commit()
    await db.refresh(cfg)
    return _to_out(cfg)


@router.delete("/api/kb/{kb_id}/llm-config", status_code=204)
async def delete_kb_config(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.owner))],
) -> None:
    kb, _ = ctx
    rows = await db.execute(select(LLMConfig).where(LLMConfig.kb_id == kb.id))
    cfg = rows.scalar_one_or_none()
    if cfg:
        await db.delete(cfg)
        await db.commit()
