import uuid

from sqlalchemy import BigInteger, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UUIDMixin
from app.models.enums import JobState, SourceKind, SourceStatus


class Blob(TimestampMixin, Base):
    """物理对象去重表:同一 sha256 全局只存一份,ref_count 归零才回收。"""

    __tablename__ = "blobs"

    sha256: Mapped[str] = mapped_column(String(64), primary_key=True)
    storage_key: Mapped[str] = mapped_column(String(500))
    size: Mapped[int] = mapped_column(BigInteger)
    mime: Mapped[str | None] = mapped_column(String(200), default=None)
    ref_count: Mapped[int] = mapped_column(default=0)


class Source(UUIDMixin, TimestampMixin, Base):
    """原始文章(逻辑引用),按 sha256 引用 blobs。"""

    __tablename__ = "sources"

    kb_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"), index=True
    )
    uploader_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), default=None
    )
    kind: Mapped[SourceKind] = mapped_column()
    original_name: Mapped[str] = mapped_column(String(500))
    url: Mapped[str | None] = mapped_column(String(2000), default=None)
    mime: Mapped[str | None] = mapped_column(String(200), default=None)
    sha256: Mapped[str] = mapped_column(String(64), index=True)
    status: Mapped[SourceStatus] = mapped_column(default=SourceStatus.pending)
    # 提取文本缓存 key;30 天生命周期到期后置空,需要时从 blob 重建
    extracted_key: Mapped[str | None] = mapped_column(String(500), default=None)
    error: Mapped[str | None] = mapped_column(Text, default=None)


class IngestJob(UUIDMixin, TimestampMixin, Base):
    """持久化摄入队列任务,存活于重启。"""

    __tablename__ = "ingest_jobs"

    kb_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("knowledge_bases.id", ondelete="CASCADE"), index=True
    )
    source_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("sources.id", ondelete="CASCADE"), index=True
    )
    state: Mapped[JobState] = mapped_column(default=JobState.queued)
    error: Mapped[str | None] = mapped_column(Text, default=None)
