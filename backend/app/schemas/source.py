import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import SourceKind, SourceStatus


class UrlIngest(BaseModel):
    url: str = Field(min_length=1, max_length=2000)


class SourceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: SourceKind
    original_name: str
    url: str | None
    mime: str | None
    sha256: str
    status: SourceStatus
    error: str | None
    created_at: datetime


class IngestAccepted(BaseModel):
    source_id: uuid.UUID
    job_id: uuid.UUID | None = None
    deduplicated: bool
