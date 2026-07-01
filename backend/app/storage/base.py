import uuid
from abc import ABC, abstractmethod


class ObjectStorage(ABC):
    """对象存储抽象:原始文件/快照/提取文本的读写。key 形如 {kb_id}/raw/{sha256}.pdf。"""

    @abstractmethod
    async def put(self, key: str, data: bytes, content_type: str | None = None) -> None: ...

    @abstractmethod
    async def get(self, key: str) -> bytes: ...

    @abstractmethod
    async def delete(self, key: str) -> None: ...

    @abstractmethod
    async def exists(self, key: str) -> bool: ...


# --- key 布局辅助 ---

def raw_key(kb_id: uuid.UUID, sha256: str, ext: str) -> str:
    ext = ext.lstrip(".")
    suffix = f".{ext}" if ext else ""
    return f"{kb_id}/raw/{sha256}{suffix}"


def snapshot_key(kb_id: uuid.UUID, sha256: str) -> str:
    return f"{kb_id}/snapshot/{sha256}.html"


def extracted_key(kb_id: uuid.UUID, sha256: str) -> str:
    return f"{kb_id}/extracted/{sha256}.txt"
