from app.ingest.slug import extract_wikilinks, slugify


def test_slugify_basic():
    assert slugify("Hello World!") == "hello-world"
    assert slugify("  Trim  Me  ") == "trim-me"
    assert slugify("") == "untitled"
    assert slugify("a---b") == "a-b"


def test_slugify_unicode_chinese():
    assert slugify("Karpathy 的 LLM-Wiki") == "karpathy-的-llm-wiki"


def test_extract_wikilinks_dedup_and_alias():
    content = "见 [[Neural Networks]] 与 [[transformer|变换器]],再看 [[Neural Networks]]"
    assert extract_wikilinks(content) == ["neural-networks", "transformer"]


def test_extract_wikilinks_none():
    assert extract_wikilinks("没有任何链接") == []
