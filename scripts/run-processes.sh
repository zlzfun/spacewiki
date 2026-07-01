#!/usr/bin/env bash
# 并发启动 后端 API / 摄入 worker / 前端,并在退出时统一清理。
# 由 `make dev` 调用(此前已完成 up/env/migrate)。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

LOG_DIR="$ROOT/.dev-logs"
mkdir -p "$LOG_DIR"

pids=()

cleanup() {
  echo ""
  echo "正在停止后端 / worker / 前端..."
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
  echo "已停止。(依赖容器仍在运行,用 'make down' 停止)"
}
trap cleanup EXIT INT TERM

echo "启动后端 API (:8000)..."
( cd backend && exec uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload ) \
  > "$LOG_DIR/backend.log" 2>&1 &
pids+=($!)

echo "启动摄入 worker..."
( cd backend && exec uv run arq app.ingest.worker.WorkerSettings ) \
  > "$LOG_DIR/worker.log" 2>&1 &
pids+=($!)

echo "启动前端 (:3000)..."
( cd frontend && exec npm run dev ) \
  > "$LOG_DIR/frontend.log" 2>&1 &
pids+=($!)

cat <<EOF

✅ 全栈已启动
   前端:    http://localhost:3000
   API 文档: http://localhost:8000/docs
   日志:     .dev-logs/{backend,worker,frontend}.log

   按 Ctrl-C 停止(依赖容器保持运行,'make down' 可停容器)
EOF

# 任一进程退出即触发清理
wait -n
