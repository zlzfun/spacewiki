from datetime import datetime

from pydantic import BaseModel

from app.models.enums import PageType


class LintPageRef(BaseModel):
    slug: str
    title: str
    type: PageType


class BrokenLink(BaseModel):
    from_slug: str
    from_title: str
    target: str  # 指向的目标 slug(在本库中不存在)


class StalePage(BaseModel):
    slug: str
    title: str
    type: PageType
    updated_at: datetime
    days: int


class LintReport(BaseModel):
    page_count: int
    broken_links: list[BrokenLink] = []
    orphans: list[LintPageRef] = []
    stale: list[StalePage] = []
    thin: list[LintPageRef] = []
