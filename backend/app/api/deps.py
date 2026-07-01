import uuid
from typing import Annotated

from fastapi import Depends, HTTPException, Path, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.security import decode_access_token
from app.models import KbMember, KnowledgeBase, KbRole, User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=True)

DbDep = Annotated[AsyncSession, Depends(get_db)]

# 角色等级:数值越大权限越高
_ROLE_LEVEL = {KbRole.reader: 1, KbRole.editor: 2, KbRole.owner: 3}


async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)], db: DbDep
) -> User:
    user_id = decode_access_token(token)
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="无效或过期的令牌"
        )
    user = await db.get(User, uuid.UUID(user_id)) if _is_uuid(user_id) else None
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="用户不存在或已禁用"
        )
    return user


def _is_uuid(value: str) -> bool:
    try:
        uuid.UUID(value)
        return True
    except ValueError:
        return False


CurrentUser = Annotated[User, Depends(get_current_user)]


async def _resolve_role(
    db: AsyncSession, kb: KnowledgeBase, user: User
) -> KbRole | None:
    """返回用户对该库的有效角色;owner 字段优先,其次成员表。"""
    if kb.owner_id == user.id:
        return KbRole.owner
    row = await db.execute(
        select(KbMember).where(
            KbMember.kb_id == kb.id, KbMember.user_id == user.id
        )
    )
    member = row.scalar_one_or_none()
    return member.role if member else None


def require_kb_role(min_role: KbRole):
    """依赖工厂:校验当前用户对路径中的 kb_id 至少具备 min_role。返回 (kb, role)。"""

    async def dependency(
        db: DbDep,
        user: CurrentUser,
        kb_id: Annotated[uuid.UUID, Path()],
    ) -> tuple[KnowledgeBase, KbRole]:
        kb = await db.get(KnowledgeBase, kb_id)
        if kb is None:
            raise HTTPException(status_code=404, detail="知识库不存在")
        role = await _resolve_role(db, kb, user)
        # 公开库允许非成员以 reader 身份只读
        if role is None and kb.is_public and min_role == KbRole.reader:
            role = KbRole.reader
        if role is None:
            raise HTTPException(status_code=403, detail="无权访问该知识库")
        if _ROLE_LEVEL[role] < _ROLE_LEVEL[min_role]:
            raise HTTPException(
                status_code=403, detail=f"需要至少 {min_role.value} 权限"
            )
        return kb, role

    return dependency
