import re
import unicodedata

_WS = re.compile(r"\s+")
_INVALID = re.compile(r"[^\w\-]", re.UNICODE)  # 保留 unicode 字母/数字(含中文)、下划线、连字符
_DASHES = re.compile(r"-{2,}")


def slugify(text: str, max_len: int = 200) -> str:
    text = unicodedata.normalize("NFKC", text).strip().lower()
    text = _WS.sub("-", text)
    text = _INVALID.sub("", text)
    text = _DASHES.sub("-", text).strip("-")
    return text[:max_len] or "untitled"


_WIKILINK = re.compile(r"\[\[([^\]|]+)(?:\|[^\]]+)?\]\]")


def extract_wikilinks(content: str) -> list[str]:
    """提取 [[目标]] 或 [[目标|别名]] 中的目标 slug 列表(去重保序)。"""
    seen: set[str] = set()
    out: list[str] = []
    for match in _WIKILINK.findall(content):
        slug = slugify(match)
        if slug and slug not in seen:
            seen.add(slug)
            out.append(slug)
    return out
