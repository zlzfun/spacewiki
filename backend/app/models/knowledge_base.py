import uuid

from sqlalchemy import BigInteger, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin
from app.models.enums import KbRole, LLMProvider


class KnowledgeBase(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "knowledge_bases"

    owner_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text, default=None)
    is_public: Mapped[bool] = mapped_column(default=False)
    storage_used: Mapped[int] = mapped_column(BigInteger, default=0)

    # schema 层:编码本库的页面类型/命名/工作流约定(对应 karpathy 的 schema 层)
    schema_config: Mapped[str | None] = mapped_column(Text, default=None)


class KbMember(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "kb_members"
    __table_args__ = (
        UniqueConstraint("kb_id", "user_id", name="uq_kb_member"),
    )

    kb_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[KbRole] = mapped_column(default=KbRole.reader)


class LLMConfig(UUIDMixin, TimestampMixin, Base):
    """用户级默认(kb_id 为空)或知识库级覆盖(owner_user_id 为空)。"""

    __tablename__ = "llm_configs"

    owner_user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, default=None
    )
    kb_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"), index=True, default=None
    )
    name: Mapped[str] = mapped_column(String(120), default="default")
    provider: Mapped[LLMProvider] = mapped_column(default=LLMProvider.openai)
    base_url: Mapped[str | None] = mapped_column(String(500), default=None)
    chat_model: Mapped[str] = mapped_column(String(200), default="gpt-4o-mini")
    embedding_model: Mapped[str] = mapped_column(
        String(200), default="text-embedding-3-small"
    )
    api_key_encrypted: Mapped[str] = mapped_column(Text)
