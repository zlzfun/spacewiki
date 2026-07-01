import asyncio
from pathlib import Path

from app.storage.base import ObjectStorage


class LocalStorage(ObjectStorage):
    """本地文件系统后端(开发用)。"""

    def __init__(self, root: str) -> None:
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        p = (self.root / key).resolve()
        if not str(p).startswith(str(self.root)):
            raise ValueError(f"非法 key,越界访问: {key}")
        return p

    async def put(self, key: str, data: bytes, content_type: str | None = None) -> None:
        def _write() -> None:
            path = self._path(key)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)

        await asyncio.to_thread(_write)

    async def get(self, key: str) -> bytes:
        return await asyncio.to_thread(self._path(key).read_bytes)

    async def delete(self, key: str) -> None:
        def _rm() -> None:
            path = self._path(key)
            path.unlink(missing_ok=True)

        await asyncio.to_thread(_rm)

    async def exists(self, key: str) -> bool:
        return await asyncio.to_thread(self._path(key).exists)
