.DEFAULT_GOAL := help
SHELL := /bin/bash

BACKEND := backend
FRONTEND := frontend
COMPOSE := cd $(BACKEND) && docker compose

.PHONY: help dev up down env migrate seed backend worker frontend \
        install test smoke logs ps clean

help: ## 显示可用命令
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

dev: env up migrate ## 一键启动全栈(服务+后端+worker+前端,Ctrl-C 停止)
	@bash scripts/run-processes.sh

install: ## 安装前后端依赖
	cd $(BACKEND) && uv sync
	cd $(FRONTEND) && npm install

env: ## 生成 backend/.env(含随机密钥,已存在则跳过)
	@if [ -f $(BACKEND)/.env ]; then \
		echo "backend/.env 已存在,跳过"; \
	else \
		KEY=$$(cd $(BACKEND) && uv run python -c "from cryptography.fernet import Fernet;print(Fernet.generate_key().decode())"); \
		SECRET=$$(cd $(BACKEND) && uv run python -c "import secrets;print(secrets.token_hex(32))"); \
		sed -e "s|^ENCRYPTION_KEY=.*|ENCRYPTION_KEY=$$KEY|" \
		    -e "s|^SECRET_KEY=.*|SECRET_KEY=$$SECRET|" \
		    $(BACKEND)/.env.example > $(BACKEND)/.env; \
		echo "已生成 backend/.env(随机 SECRET_KEY / ENCRYPTION_KEY)"; \
	fi

up: ## 启动依赖容器(postgres/minio/redis)并等待就绪
	$(COMPOSE) up -d
	@echo "等待 postgres 就绪..."
	@for i in $$(seq 1 30); do \
		if $(COMPOSE) exec -T postgres pg_isready -U spacewiki >/dev/null 2>&1; then \
			echo "postgres 就绪"; break; \
		fi; sleep 2; \
	done

down: ## 停止依赖容器
	$(COMPOSE) down

migrate: ## 运行数据库迁移
	cd $(BACKEND) && uv run alembic upgrade head

backend: ## 仅启动后端 API(前台)
	cd $(BACKEND) && uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

worker: ## 仅启动摄入 worker(前台)
	cd $(BACKEND) && uv run arq app.ingest.worker.WorkerSettings

frontend: ## 仅启动前端(前台)
	cd $(FRONTEND) && npm run dev

test: ## 运行后端单元测试
	cd $(BACKEND) && uv run pytest -q

smoke: ## 端到端冒烟(可加 SMOKE_LLM_KEY=sk-... 跑完整流程)
	cd $(BACKEND) && uv run python scripts/smoke.py

logs: ## 跟踪容器日志
	$(COMPOSE) logs -f

ps: ## 查看容器状态
	$(COMPOSE) ps

clean: ## 停止容器并删除数据卷(危险:清空数据)
	$(COMPOSE) down -v
