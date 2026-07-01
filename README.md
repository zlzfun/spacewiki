# SpaceWiki

平台化、多租户的 **LLM-Wiki** —— 把 karpathy 的“持久化自维护 wiki”理念(摄入 / 查询 / 维护)搬到云端多租户协作平台。

- 登录鉴权、多知识库、成员协作(owner / editor / reader)
- 用户级 + 知识库级可配 LLM 接口(密钥加密存储)
- 摄入各种来源(上传文件 / 网页链接)→ LLM 增量维护互链的 markdown wiki
- 只读角色可阅读 / 提问;可导出为标准 `.md` 文件树

## 存储方案(核心)

- **Wiki 页面以 PostgreSQL 为真实来源**(markdown 正文 + `pgvector` 向量),摄入在单事务内更新「正文 + 链接图 + 版本 + 溯源 + 向量」。
- **对象存储只放原始文件**(不可变二进制),全局 SHA256 去重 + 引用计数;提取文本为 30 天短期缓存,可从原件重建。
- 导出为 markdown 文件树,兑现“文件即真相”的可移植性。

详见规划:`/Users/zhuliuzi/.claude/plans/`。

## 结构

```
backend/    FastAPI + SQLAlchemy/pgvector + arq 队列 + 对象存储抽象
frontend/   Next.js 功能骨架(无视效,二期做设计)
```

## 快速开始

```bash
# 1) 起依赖服务(需要 Docker)
cd backend && docker compose up -d          # postgres(pgvector) + minio + redis

# 2) 后端
uv sync
cp .env.example .env                         # 设置 ENCRYPTION_KEY 等
uv run alembic upgrade head
uv run uvicorn app.main:app --reload         # http://localhost:8000/docs
uv run arq app.ingest.worker.WorkerSettings  # 摄入队列 worker(另开终端)

# 3) 前端
cd ../frontend && npm install && npm run dev # http://localhost:3000
```

## 测试

```bash
cd backend && uv run pytest          # 离线单元测试(存储/提取/去重/加密/解析/导出)
```

## 端到端验证清单

见规划文件的“验证方式”一节:注册 → 建库 → 配 LLM → 上传 PDF/URL → 观察摄入 →
检查 wiki 页面 / 链接 / 版本 / 溯源 → 重复上传命中去重 → reader 只读 → 提问 → 导出。
