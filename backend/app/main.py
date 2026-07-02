from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    auth,
    export,
    knowledge_base,
    lint,
    llm_config,
    query,
    sources,
    wiki,
)
from app.core.config import settings

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(knowledge_base.router)
app.include_router(llm_config.router)
app.include_router(sources.router)
app.include_router(wiki.router)
app.include_router(wiki.graph_router)
app.include_router(query.router)
app.include_router(export.router)
app.include_router(lint.router)


@app.get("/health", tags=["meta"])
async def health() -> dict[str, str]:
    return {"status": "ok", "app": settings.app_name}
