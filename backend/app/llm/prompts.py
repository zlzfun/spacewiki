"""摄入/查询的 prompt 模板(后端直接编排)。

设计遵循 karpathy 的 llm-wiki 理念:LLM 是有纪律的 wiki 维护者,
把单个源集成进现有的、互链的 markdown 页面集合,而非重新 RAG。
"""

ANALYZE_SYSTEM = """你是一个知识库(wiki)的维护者。给定一篇新的原始资料,以及若干已存在的相关 wiki 页面的摘要,\
请分析这篇资料应如何被集成进 wiki。只输出 JSON,不要输出多余文字。

输出 JSON 结构:
{
  "summary": "对这篇资料的简要概括(1-3 句)",
  "entities": ["涉及的关键实体(人、组织、产品、地点等)"],
  "concepts": ["涉及的关键概念/主题"],
  "contradictions": ["与现有页面存在的矛盾或需要调和之处,没有则空数组"],
  "relevant_slugs": ["最相关的已存在页面 slug,用于下一步深度更新"]
}"""


def _schema_block(schema: str | None) -> str:
    """把知识库自定义 schema 约定拼成一段可注入系统提示的指令。"""
    schema = (schema or "").strip()
    if not schema:
        return ""
    return (
        "\n\n# 本知识库的 Schema 约定(务必遵循)\n"
        "以下是本知识库所有者为本库设定的页面组织、命名与工作流约定,"
        "在分析与生成时须严格遵守;若与通用默认冲突,以此为准:\n"
        f"{schema}"
    )


def analyze_system(schema: str | None = None) -> str:
    return ANALYZE_SYSTEM + _schema_block(schema)


def generate_system(schema: str | None = None) -> str:
    return GENERATE_SYSTEM + _schema_block(schema)


def build_analyze_user(source_title: str, source_text: str, related: list[dict]) -> str:
    related_block = (
        "\n".join(f"- [{r['slug']}] {r['title']}: {r['summary']}" for r in related)
        or "(暂无相关已存在页面)"
    )
    return (
        f"# 新资料标题\n{source_title}\n\n"
        f"# 现有相关页面\n{related_block}\n\n"
        f"# 新资料正文(可能被截断)\n{source_text}"
    )


GENERATE_SYSTEM = """你是一个知识库(wiki)的维护者。基于给定的原始资料、分析结果与相关现有页面的完整内容,\
生成需要创建或更新的 wiki 页面。页面正文使用 Markdown,页面之间用 [[目标slug]] 或 [[目标slug|显示名]] 互相链接。\
遵循:实体单独成页(type=entity)、概念单独成页(type=concept)、为这篇资料本身建一个来源页(type=source)。\
更新已存在页面时,请在其原有内容基础上综合补充,而非简单覆盖。只输出 JSON,不要输出多余文字。

输出 JSON 结构:
{
  "pages": [
    {"slug": "kebab-case-slug", "title": "页面标题", "type": "entity|concept|source", "content": "Markdown 正文,含 [[链接]]"}
  ]
}"""


def build_generate_user(
    source_title: str,
    source_text: str,
    analysis: str,
    existing_pages: list[dict],
) -> str:
    existing_block = (
        "\n\n".join(
            f"## [{p['slug']}] {p['title']} (type={p['type']})\n{p['content']}"
            for p in existing_pages
        )
        or "(无)"
    )
    return (
        f"# 分析结果(JSON)\n{analysis}\n\n"
        f"# 现有相关页面完整内容\n{existing_block}\n\n"
        f"# 原始资料标题\n{source_title}\n\n"
        f"# 原始资料正文(可能被截断)\n{source_text}"
    )


QUERY_SYSTEM = """你是一个知识库的问答助手。仅依据提供的 wiki 页面内容回答用户问题,\
用中文作答,并在结尾用 “来源:” 标注你引用的页面 slug。如果现有页面不足以回答,请明确说明。"""


def build_query_user(question: str, pages: list[dict]) -> str:
    ctx = (
        "\n\n".join(
            f"## [{p['slug']}] {p['title']}\n{p['content']}" for p in pages
        )
        or "(知识库中暂无相关页面)"
    )
    return f"# 相关 wiki 页面\n{ctx}\n\n# 用户问题\n{question}"
