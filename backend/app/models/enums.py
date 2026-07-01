import enum


class KbRole(str, enum.Enum):
    owner = "owner"
    editor = "editor"
    reader = "reader"


class SourceKind(str, enum.Enum):
    url = "url"
    file = "file"


class SourceStatus(str, enum.Enum):
    pending = "pending"
    extracted = "extracted"
    ingested = "ingested"
    failed = "failed"


class PageType(str, enum.Enum):
    entity = "entity"
    concept = "concept"
    source = "source"
    index = "index"
    log = "log"
    overview = "overview"


class JobState(str, enum.Enum):
    queued = "queued"
    running = "running"
    done = "done"
    failed = "failed"


class LLMProvider(str, enum.Enum):
    openai = "openai"       # 及所有 OpenAI 兼容接口
    anthropic = "anthropic"


class RevisionAuthorKind(str, enum.Enum):
    llm = "llm"
    user = "user"
