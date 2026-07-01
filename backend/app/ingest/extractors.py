"""从各种格式的原始文件/网页提取纯文本。

文件类提取是 CPU 同步操作,调用方应用 asyncio.to_thread 包裹;
URL 抓取是异步网络操作。
"""

from __future__ import annotations

import io
from pathlib import Path


class ExtractionError(Exception):
    pass


def _ext(filename: str) -> str:
    return Path(filename).suffix.lower().lstrip(".")


def extract_pdf(data: bytes) -> str:
    import fitz  # pymupdf

    parts: list[str] = []
    with fitz.open(stream=data, filetype="pdf") as doc:
        for page in doc:
            parts.append(page.get_text())
    return "\n".join(parts).strip()


def extract_docx(data: bytes) -> str:
    from docx import Document

    doc = Document(io.BytesIO(data))
    lines = [p.text for p in doc.paragraphs]
    for table in doc.tables:
        for row in table.rows:
            lines.append("\t".join(cell.text for cell in row.cells))
    return "\n".join(lines).strip()


def extract_pptx(data: bytes) -> str:
    from pptx import Presentation

    prs = Presentation(io.BytesIO(data))
    lines: list[str] = []
    for i, slide in enumerate(prs.slides, 1):
        lines.append(f"# Slide {i}")
        for shape in slide.shapes:
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    text = "".join(run.text for run in para.runs)
                    if text:
                        lines.append(text)
    return "\n".join(lines).strip()


def extract_xlsx(data: bytes) -> str:
    from openpyxl import load_workbook

    wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    lines: list[str] = []
    for ws in wb.worksheets:
        lines.append(f"# Sheet: {ws.title}")
        for row in ws.iter_rows(values_only=True):
            cells = [str(c) for c in row if c is not None]
            if cells:
                lines.append("\t".join(cells))
    wb.close()
    return "\n".join(lines).strip()


def extract_html(data: bytes) -> str:
    import trafilatura

    html = data.decode("utf-8", errors="replace")
    text = trafilatura.extract(html) or ""
    return text.strip()


def extract_plain(data: bytes) -> str:
    return data.decode("utf-8", errors="replace").strip()


# 扩展名 → 提取器
_BY_EXT = {
    "pdf": extract_pdf,
    "docx": extract_docx,
    "pptx": extract_pptx,
    "xlsx": extract_xlsx,
    "html": extract_html,
    "htm": extract_html,
    "md": extract_plain,
    "markdown": extract_plain,
    "txt": extract_plain,
    "text": extract_plain,
    "csv": extract_plain,
}


def extract_text(data: bytes, filename: str, mime: str | None = None) -> str:
    """按文件名/mime 选择提取器,输出纯文本。"""
    ext = _ext(filename)
    fn = _BY_EXT.get(ext)
    if fn is None and mime:
        if "pdf" in mime:
            fn = extract_pdf
        elif "wordprocessingml" in mime:
            fn = extract_docx
        elif "presentationml" in mime:
            fn = extract_pptx
        elif "spreadsheetml" in mime:
            fn = extract_xlsx
        elif "html" in mime:
            fn = extract_html
        elif mime.startswith("text/"):
            fn = extract_plain
    if fn is None:
        # 兜底:尝试按纯文本解码
        fn = extract_plain
    try:
        return fn(data)
    except Exception as exc:  # noqa: BLE001
        raise ExtractionError(f"提取失败({ext or mime}): {exc}") from exc
