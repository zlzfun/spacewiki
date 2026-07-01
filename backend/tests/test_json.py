import pytest

from app.ingest.pipeline import extract_json


def test_plain_json():
    assert extract_json('{"a": 1}') == {"a": 1}


def test_fenced_json():
    assert extract_json('```json\n{"pages": []}\n```') == {"pages": []}


def test_json_with_noise():
    assert extract_json('前言 {"x": [1, 2]} 后记') == {"x": [1, 2]}


def test_invalid_json_raises():
    with pytest.raises(Exception):
        extract_json("not json at all")
