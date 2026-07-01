"""把知识库导出为标准 markdown 文件树(zip),兑现 karpathy “文件即真相” 的可移植性。

布局:
  index.md, log.md, overview.md
  entities/<slug>.md
  concepts/<slug>.md
  sources/<slug>.md
"""

from __future__ import annotations

import io
import uuid
import zipfile

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import PageType, WikiPage

_FOLDER = {
    PageType.entity: "entities",
    PageType.concept: "concepts",
    PageType.source: "sources",
}
_TOP = {PageType.index: "index", PageType.log: "log", PageType.overview: "overview"}


async def build_export_zip(db: AsyncSession, kb_id: uuid.UUID) -> bytes:
    rows = await db.execute(select(WikiPage).where(WikiPage.kb_id == kb_id))
    pages = list(rows.scalars())

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for page in pages:
            if page.type in _TOP:
                path = f"{_TOP[page.type]}.md"
            else:
                folder = _FOLDER.get(page.type, "pages")
                path = f"{folder}/{page.slug}.md"
            front = f"---\ntitle: {page.title}\nslug: {page.slug}\ntype: {page.type.value}\n---\n\n"
            zf.writestr(path, front + page.content)
    return buf.getvalue()
