import io

from app.ingest.extractors import extract_text


def test_extract_docx():
    from docx import Document

    d = Document()
    d.add_paragraph("Hello DOCX")
    d.add_paragraph("第二段中文")
    buf = io.BytesIO()
    d.save(buf)
    assert extract_text(buf.getvalue(), "a.docx") == "Hello DOCX\n第二段中文"


def test_extract_xlsx():
    from openpyxl import Workbook

    wb = Workbook()
    ws = wb.active
    ws.append(["名称", "值"])
    ws.append(["x", 42])
    buf = io.BytesIO()
    wb.save(buf)
    text = extract_text(buf.getvalue(), "a.xlsx")
    assert "名称\t值" in text and "x\t42" in text


def test_extract_pdf():
    import fitz

    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Hello PDF world")
    data = doc.tobytes()
    doc.close()
    assert "Hello PDF world" in extract_text(data, "a.pdf")


def test_extract_markdown_plain():
    assert extract_text("# 标题\n正文".encode(), "a.md") == "# 标题\n正文"


def test_extract_html_by_mime():
    html = b"<html><body><article><p>This is the main body content of the page.</p></article></body></html>"
    out = extract_text(html, "noext", mime="text/html")
    assert "main body content" in out
