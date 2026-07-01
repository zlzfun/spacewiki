from functools import lru_cache

from app.core.config import settings
from app.storage.base import (
    ObjectStorage,
    extracted_key,
    raw_key,
    snapshot_key,
)
from app.storage.local import LocalStorage


@lru_cache
def get_storage() -> ObjectStorage:
    if settings.storage_backend == "s3":
        from app.storage.s3 import S3Storage

        return S3Storage()
    return LocalStorage(settings.storage_local_root)


__all__ = [
    "ObjectStorage",
    "get_storage",
    "raw_key",
    "snapshot_key",
    "extracted_key",
]
