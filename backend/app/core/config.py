from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    # App
    app_name: str = "SpaceWiki"
    debug: bool = False
    secret_key: str = "dev-secret-change-me"
    encryption_key: str = ""  # Fernet key (base64 32 bytes); 空则从 secret_key 派生
    access_token_expire_minutes: int = 60 * 24 * 7

    # Database
    database_url: str = "postgresql+asyncpg://spacewiki:spacewiki@localhost:5432/spacewiki"

    # Redis / queue
    redis_url: str = "redis://localhost:6379/0"

    # Storage
    storage_backend: Literal["local", "s3"] = "local"
    storage_local_root: str = "./_storage"
    s3_endpoint_url: str = "http://localhost:9000"
    s3_region: str = "us-east-1"
    s3_bucket: str = "spacewiki"
    s3_access_key: str = "minioadmin"
    s3_secret_key: str = "minioadmin"

    # 存储策略
    default_user_quota_bytes: int = 5 * 1024 * 1024 * 1024
    extracted_ttl_days: int = 30

    # 检索 / 向量
    embedding_dim: int = 1536


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
