import uuid

from pgvector.sqlalchemy import Vector
from sqlalchemy import ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.config import settings
from app.models.base import Base, TimestampMixin, UUIDMixin
from app.models.enums import PageType, RevisionAuthorKind


class WikiPage(UUIDMixin, TimestampMixin, Base):
    """Wiki 页面 —— 真实来源(markdown 正文入库 + 向量)。"""

    __tablename__ = "wiki_pages"
    __table_args__ = (
        UniqueConstraint("kb_id", "slug", name="uq_wiki_page_slug"),
    )

    kb_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"), index=True
    )
    slug: Mapped[str] = mapped_column(String(300), index=True)
    title: Mapped[str] = mapped_column(String(500))
    type: Mapped[PageType] = mapped_column(default=PageType.concept)
    content: Mapped[str] = mapped_column(Text, default="")
    embedding: Mapped[list[float] | None] = mapped_column(
        Vector(settings.embedding_dim), default=None
    )


class PageLink(Base):
    """页面间链接(解析 [[wikilink]]),支撑反向链接/孤儿检测/图谱。"""

    __tablename__ = "page_links"
    __table_args__ = (
        UniqueConstraint("from_page_id", "to_page_id", name="uq_page_link"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    kb_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"), index=True
    )
    from_page_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("wiki_pages.id", ondelete="CASCADE"), index=True
    )
    to_page_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("wiki_pages.id", ondelete="CASCADE"), index=True
    )


class PageRevision(UUIDMixin, TimestampMixin, Base):
    """版本历史:审计与回滚。"""

    __tablename__ = "page_revisions"

    page_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("wiki_pages.id", ondelete="CASCADE"), index=True
    )
    content: Mapped[str] = mapped_column(Text)
    author_kind: Mapped[RevisionAuthorKind] = mapped_column()
    author_user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), default=None
    )
    triggered_by_source_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("sources.id", ondelete="SET NULL"), default=None
    )


class PageSource(Base):
    """溯源:页面综合自哪些原始源。"""

    __tablename__ = "page_sources"
    __table_args__ = (
        UniqueConstraint("page_id", "source_id", name="uq_page_source"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    page_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("wiki_pages.id", ondelete="CASCADE"), index=True
    )
    source_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sources.id", ondelete="CASCADE"), index=True
    )
