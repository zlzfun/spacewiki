import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbDep, require_kb_role
from app.models import KbMember, KbRole, KnowledgeBase, User
from app.schemas.knowledge_base import (
    KbCreate,
    KbOut,
    KbUpdate,
    MemberAdd,
    MemberOut,
    MemberRoleUpdate,
)

router = APIRouter(prefix="/api/kb", tags=["knowledge_base"])


def _kb_out(kb: KnowledgeBase, role: KbRole | None) -> KbOut:
    return KbOut.model_validate(kb).model_copy(update={"my_role": role})


@router.post("", response_model=KbOut, status_code=status.HTTP_201_CREATED)
async def create_kb(payload: KbCreate, db: DbDep, user: CurrentUser) -> KbOut:
    kb = KnowledgeBase(
        owner_id=user.id,
        name=payload.name,
        description=payload.description,
        is_public=payload.is_public,
    )
    db.add(kb)
    await db.commit()
    await db.refresh(kb)
    return _kb_out(kb, KbRole.owner)


@router.get("", response_model=list[KbOut])
async def list_kbs(db: DbDep, user: CurrentUser) -> list[KbOut]:
    # 我拥有的 + 我作为成员加入的
    owned = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.owner_id == user.id)
    )
    member_rows = await db.execute(
        select(KnowledgeBase, KbMember.role)
        .join(KbMember, KbMember.kb_id == KnowledgeBase.id)
        .where(KbMember.user_id == user.id)
    )
    result: list[KbOut] = [
        _kb_out(kb, KbRole.owner)
        for kb in owned.scalars()
    ]
    for kb, role in member_rows.all():
        result.append(_kb_out(kb, role))
    return result


@router.get("/{kb_id}", response_model=KbOut)
async def get_kb(
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> KbOut:
    kb, role = ctx
    return _kb_out(kb, role)


@router.patch("/{kb_id}", response_model=KbOut)
async def update_kb(
    payload: KbUpdate,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.owner))],
) -> KbOut:
    kb, role = ctx
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(kb, field, value)
    await db.commit()
    await db.refresh(kb)
    return _kb_out(kb, role)


@router.delete("/{kb_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_kb(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.owner))],
) -> None:
    kb, _ = ctx
    await db.delete(kb)
    await db.commit()


# --- 成员管理(仅 owner) ---


@router.get("/{kb_id}/members", response_model=list[MemberOut])
async def list_members(
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.reader))],
) -> list[MemberOut]:
    kb, _ = ctx
    rows = await db.execute(
        select(User, KbMember.role)
        .join(KbMember, KbMember.user_id == User.id)
        .where(KbMember.kb_id == kb.id)
    )
    members = [
        MemberOut(
            user_id=u.id, email=u.email, display_name=u.display_name, role=role
        )
        for u, role in rows.all()
    ]
    owner = await db.get(User, kb.owner_id)
    if owner:
        members.insert(
            0,
            MemberOut(
                user_id=owner.id,
                email=owner.email,
                display_name=owner.display_name,
                role=KbRole.owner,
            ),
        )
    return members


@router.post("/{kb_id}/members", response_model=MemberOut, status_code=201)
async def add_member(
    payload: MemberAdd,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.owner))],
) -> MemberOut:
    kb, _ = ctx
    row = await db.execute(select(User).where(User.email == payload.email))
    target = row.scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    if target.id == kb.owner_id:
        raise HTTPException(status_code=409, detail="该用户已是库所有者")
    existing = await db.execute(
        select(KbMember).where(
            KbMember.kb_id == kb.id, KbMember.user_id == target.id
        )
    )
    member = existing.scalar_one_or_none()
    if member:
        member.role = payload.role
    else:
        member = KbMember(kb_id=kb.id, user_id=target.id, role=payload.role)
        db.add(member)
    await db.commit()
    return MemberOut(
        user_id=target.id,
        email=target.email,
        display_name=target.display_name,
        role=payload.role,
    )


@router.patch("/{kb_id}/members/{user_id}", response_model=MemberOut)
async def update_member_role(
    user_id: uuid.UUID,
    payload: MemberRoleUpdate,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.owner))],
) -> MemberOut:
    kb, _ = ctx
    row = await db.execute(
        select(KbMember).where(
            KbMember.kb_id == kb.id, KbMember.user_id == user_id
        )
    )
    member = row.scalar_one_or_none()
    if member is None:
        raise HTTPException(status_code=404, detail="成员不存在")
    member.role = payload.role
    await db.commit()
    target = await db.get(User, user_id)
    return MemberOut(
        user_id=user_id,
        email=target.email,
        display_name=target.display_name,
        role=payload.role,
    )


@router.delete("/{kb_id}/members/{user_id}", status_code=204)
async def remove_member(
    user_id: uuid.UUID,
    db: DbDep,
    ctx: Annotated[tuple, Depends(require_kb_role(KbRole.owner))],
) -> None:
    kb, _ = ctx
    row = await db.execute(
        select(KbMember).where(
            KbMember.kb_id == kb.id, KbMember.user_id == user_id
        )
    )
    member = row.scalar_one_or_none()
    if member:
        await db.delete(member)
        await db.commit()
