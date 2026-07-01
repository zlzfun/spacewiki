import httpx

from app.ingest.extractors import extract_html

_UA = "Mozilla/5.0 (compatible; SpaceWikiBot/0.1; +https://spacewiki.local)"


async def fetch_url(url: str, timeout: float = 30.0) -> tuple[bytes, str]:
    """抓取网页,返回 (原始 HTML 字节, 提取的正文文本)。

    只保存精简 HTML + 正文文本,不抓整页静态资源。
    """
    async with httpx.AsyncClient(
        follow_redirects=True, timeout=timeout, headers={"User-Agent": _UA}
    ) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        html_bytes = resp.content
    text = extract_html(html_bytes)
    return html_bytes, text
