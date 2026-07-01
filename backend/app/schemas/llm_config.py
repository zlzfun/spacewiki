import uuid

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import LLMProvider


class LLMConfigCreate(BaseModel):
    name: str = Field(default="default", max_length=120)
    provider: LLMProvider = LLMProvider.openai
    base_url: str | None = None
    chat_model: str = "gpt-4o-mini"
    embedding_model: str = "text-embedding-3-small"
    api_key: str = Field(min_length=1)


class LLMConfigOut(BaseModel):
    """输出永不含明文/密文 api_key,仅标记是否已配置。"""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    provider: LLMProvider
    base_url: str | None
    chat_model: str
    embedding_model: str
    has_api_key: bool = True
