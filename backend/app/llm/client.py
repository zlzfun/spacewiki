"""统一 LLM 客户端:chat 支持 OpenAI 兼容与 Anthropic;embedding 走 OpenAI 兼容接口。

嵌入始终通过 OpenAI 兼容的 embeddings 接口(base_url/api_key)完成 —— Anthropic 本身
不提供 embeddings,使用 Anthropic 作为 chat 提供方时,embedding 需指向 OpenAI 兼容端点。
"""

from __future__ import annotations

from dataclasses import dataclass

from app.models.enums import LLMProvider


@dataclass
class LLMSettings:
    provider: LLMProvider
    api_key: str
    base_url: str | None
    chat_model: str
    embedding_model: str


class UnifiedLLMClient:
    def __init__(self, cfg: LLMSettings) -> None:
        self.cfg = cfg

    async def chat(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        json_mode: bool = False,
    ) -> str:
        if self.cfg.provider == LLMProvider.anthropic:
            return await self._chat_anthropic(messages, temperature, max_tokens)
        return await self._chat_openai(messages, temperature, max_tokens, json_mode)

    async def _chat_openai(
        self,
        messages: list[dict[str, str]],
        temperature: float,
        max_tokens: int,
        json_mode: bool,
    ) -> str:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=self.cfg.api_key, base_url=self.cfg.base_url)
        kwargs: dict = {}
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        resp = await client.chat.completions.create(
            model=self.cfg.chat_model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            **kwargs,
        )
        return resp.choices[0].message.content or ""

    async def _chat_anthropic(
        self, messages: list[dict[str, str]], temperature: float, max_tokens: int
    ) -> str:
        from anthropic import AsyncAnthropic

        client = AsyncAnthropic(api_key=self.cfg.api_key, base_url=self.cfg.base_url)
        system = "\n\n".join(m["content"] for m in messages if m["role"] == "system")
        convo = [
            {"role": m["role"], "content": m["content"]}
            for m in messages
            if m["role"] in ("user", "assistant")
        ]
        resp = await client.messages.create(
            model=self.cfg.chat_model,
            system=system or None,
            messages=convo,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return "".join(
            block.text for block in resp.content if block.type == "text"
        )

    async def embed(self, texts: list[str]) -> list[list[float]]:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=self.cfg.api_key, base_url=self.cfg.base_url)
        resp = await client.embeddings.create(
            model=self.cfg.embedding_model, input=texts
        )
        return [item.embedding for item in resp.data]

    async def embed_one(self, text: str) -> list[float]:
        return (await self.embed([text]))[0]
