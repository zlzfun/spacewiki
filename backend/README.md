# SpaceWiki Backend

平台化 LLM-Wiki 后端(FastAPI + PostgreSQL/pgvector + 对象存储 + Redis 队列)。

见根目录方案:`../*.md` 或 `/Users/zhuliuzi/.claude/plans/`。

## 本地开发

```bash
uv sync                      # 安装依赖(自动使用 Python 3.12)
cp .env.example .env         # 按需修改
docker compose up -d         # 起 postgres(pgvector) + minio + redis(需要 Docker)
uv run alembic upgrade head  # 建表
uv run uvicorn app.main:app --reload
uv run arq app.ingest.worker.WorkerSettings   # 摄入队列 worker
```

## 目录

```
app/
  api/         FastAPI 路由
  models/      SQLAlchemy 模型
  storage/     对象存储抽象(local / s3)
  ingest/      提取 + 摄入 pipeline + 队列 worker
  llm/         LLM 客户端抽象与检索
  retrieval/   pgvector + tsvector 检索
  export/      导出为 .md 文件树
  core/        配置、加密、依赖
```
