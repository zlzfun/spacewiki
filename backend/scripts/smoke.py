"""端到端冒烟脚本:在服务起齐后一键跑通主流程。

前置:后端(uvicorn)+ worker(arq)+ postgres/redis/minio 均已启动。
用法:
    uv run python scripts/smoke.py
可选环境变量:
    SMOKE_BASE   后端地址(默认 http://localhost:8000)
    SMOKE_LLM_KEY / SMOKE_BASE_URL / SMOKE_CHAT_MODEL / SMOKE_EMB_MODEL
                 配置知识库级 LLM;未提供则跳过摄入/提问步骤。
    SMOKE_PDF    要上传的本地文件路径(默认生成一个临时 PDF)
"""

from __future__ import annotations

import os
import time
import uuid

import httpx

BASE = os.environ.get("SMOKE_BASE", "http://localhost:8000")
LLM_KEY = os.environ.get("SMOKE_LLM_KEY")


def _make_pdf() -> tuple[str, bytes]:
    import fitz

    doc = fitz.open()
    page = doc.new_page()
    page.insert_text(
        (72, 72),
        "Karpathy proposed llm-wiki: an LLM maintains a persistent, "
        "interlinked markdown knowledge base instead of re-running RAG.",
    )
    data = doc.tobytes()
    doc.close()
    return "karpathy-llmwiki.pdf", data


def main() -> None:
    c = httpx.Client(base_url=BASE, timeout=60)
    assert c.get("/health").json()["status"] == "ok"
    print("✓ health")

    email = f"smoke+{uuid.uuid4().hex[:8]}@example.com"
    tok = c.post(
        "/api/auth/register",
        json={"email": email, "display_name": "Smoke", "password": "password123"},
    ).json()["access_token"]
    auth = {"Authorization": f"Bearer {tok}"}
    print("✓ 注册/登录")

    kb = c.post("/api/kb", headers=auth, json={"name": "冒烟库", "description": "e2e"}).json()
    kb_id = kb["id"]
    assert kb["my_role"] == "owner"
    print(f"✓ 建库 {kb_id}")

    if LLM_KEY:
        c.put(
            f"/api/kb/{kb_id}/llm-config",
            headers=auth,
            json={
                "provider": "openai",
                "base_url": os.environ.get("SMOKE_BASE_URL"),
                "chat_model": os.environ.get("SMOKE_CHAT_MODEL", "gpt-4o-mini"),
                "embedding_model": os.environ.get(
                    "SMOKE_EMB_MODEL", "text-embedding-3-small"
                ),
                "api_key": LLM_KEY,
            },
        ).raise_for_status()
        print("✓ 配置知识库 LLM")

    if os.environ.get("SMOKE_PDF"):
        name = os.path.basename(os.environ["SMOKE_PDF"])
        with open(os.environ["SMOKE_PDF"], "rb") as f:
            data = f.read()
    else:
        name, data = _make_pdf()

    r = c.post(
        f"/api/kb/{kb_id}/sources/file",
        headers=auth,
        files={"file": (name, data, "application/pdf")},
    ).json()
    src_id = r["source_id"]
    print(f"✓ 上传源 {src_id} (deduplicated={r['deduplicated']})")

    # 去重校验:再传一次应命中
    r2 = c.post(
        f"/api/kb/{kb_id}/sources/file",
        headers=auth,
        files={"file": (name, data, "application/pdf")},
    ).json()
    assert r2["deduplicated"] is True and r2["source_id"] == src_id
    print("✓ 重复上传命中去重")

    if not LLM_KEY:
        print("⚠ 未提供 SMOKE_LLM_KEY,跳过摄入/提问/页面校验")
        print("SMOKE OK(基础流程)")
        return

    # 轮询摄入状态
    for _ in range(60):
        s = c.get(f"/api/kb/{kb_id}/sources/{src_id}", headers=auth).json()
        if s["status"] in ("ingested", "failed"):
            break
        time.sleep(2)
    assert s["status"] == "ingested", f"摄入未完成: {s}"
    print("✓ 摄入完成")

    pages = c.get(f"/api/kb/{kb_id}/pages", headers=auth).json()
    assert len(pages) > 0, "未生成任何 wiki 页面"
    print(f"✓ 生成 {len(pages)} 个页面")

    ans = c.post(
        f"/api/kb/{kb_id}/query", headers=auth, json={"question": "什么是 llm-wiki?"}
    ).json()
    assert ans["answer"], "问答无返回"
    print("✓ 提问返回,来源:", ans["source_slugs"])

    z = c.get(f"/api/kb/{kb_id}/export", headers=auth)
    assert z.headers["content-type"] == "application/zip" and z.content
    print(f"✓ 导出 zip {len(z.content)} 字节")

    print("SMOKE OK(完整流程)")


if __name__ == "__main__":
    main()
