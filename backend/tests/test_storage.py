import tempfile
import uuid

import pytest

from app.storage.base import extracted_key, raw_key, snapshot_key
from app.storage.local import LocalStorage


async def test_local_roundtrip():
    with tempfile.TemporaryDirectory() as d:
        s = LocalStorage(d)
        key = raw_key(uuid.uuid4(), "abc123", "pdf")
        assert not await s.exists(key)
        await s.put(key, b"hello", "application/pdf")
        assert await s.exists(key)
        assert await s.get(key) == b"hello"
        await s.delete(key)
        assert not await s.exists(key)


async def test_path_traversal_blocked():
    with tempfile.TemporaryDirectory() as d:
        s = LocalStorage(d)
        with pytest.raises(ValueError):
            s._path("../../etc/passwd")


def test_key_layout():
    kb = uuid.uuid4()
    assert raw_key(kb, "sha", "pdf") == f"{kb}/raw/sha.pdf"
    assert raw_key(kb, "sha", "") == f"{kb}/raw/sha"
    assert snapshot_key(kb, "sha") == f"{kb}/snapshot/sha.html"
    assert extracted_key(kb, "sha") == f"{kb}/extracted/sha.txt"
