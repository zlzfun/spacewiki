import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import PageType


class PageSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    type: PageType
    updated_at: datetime


class PageLinkRef(BaseModel):
    slug: str
    title: str


class PageDetail(BaseModel):
    id: uuid.UUID
    slug: str
    title: str
    type: PageType
    content: str
    updated_at: datetime
    links: list[PageLinkRef] = []
    backlinks: list[PageLinkRef] = []
    source_ids: list[uuid.UUID] = []


class GraphNode(BaseModel):
    slug: str
    title: str
    type: PageType


class GraphEdge(BaseModel):
    source: str  # from slug
    target: str  # to slug


class GraphOut(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]


class QueryRequest(BaseModel):
    question: str
    save_as_page: bool = False


class QueryResponse(BaseModel):
    answer: str
    source_slugs: list[str]
