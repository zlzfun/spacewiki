"use client";

import { use, useEffect, useState } from "react";
import { api } from "@/lib/api";

type Source = { id: string; original_name: string; status: string; error: string | null };
type Page = { slug: string; title: string; type: string };

export default function KbDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [kb, setKb] = useState<any>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [url, setUrl] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // LLM 配置表单
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [chatModel, setChatModel] = useState("gpt-4o-mini");
  const [embModel, setEmbModel] = useState("text-embedding-3-small");

  // 成员
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState("reader");

  async function refresh() {
    try {
      setKb(await api.getKb(id));
      setSources(await api.listSources(id));
      setPages(await api.listPages(id));
    } catch (e) {
      setErr(String(e));
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg("上传中…");
    try {
      const r = await api.uploadFile(id, file);
      setMsg(r.deduplicated ? "命中去重(未重复摄入)" : "已入队摄入");
      refresh();
    } catch (e) {
      setErr(String(e));
    }
  }

  async function onIngestUrl(e: React.FormEvent) {
    e.preventDefault();
    setMsg("抓取中…");
    try {
      await api.ingestUrl(id, url);
      setUrl("");
      setMsg("已入队摄入");
      refresh();
    } catch (e) {
      setErr(String(e));
    }
  }

  async function onQuery(e: React.FormEvent) {
    e.preventDefault();
    setAnswer("查询中…");
    try {
      const r = await api.query(id, question);
      setAnswer(r.answer + "\n\n来源:" + r.source_slugs.join(", "));
    } catch (e) {
      setAnswer(String(e));
    }
  }

  async function onSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.setLlmConfig(id, {
        provider: "openai",
        base_url: baseUrl || null,
        chat_model: chatModel,
        embedding_model: embModel,
        api_key: apiKey,
      });
      setMsg("LLM 配置已保存");
      setApiKey("");
    } catch (e) {
      setErr(String(e));
    }
  }

  async function onAddMember(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.addMember(id, memberEmail, memberRole);
      setMsg("成员已添加");
      setMemberEmail("");
    } catch (e) {
      setErr(String(e));
    }
  }

  const apiBase = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

  return (
    <div>
      <p>
        <a href="/">← 返回</a>
      </p>
      <h3>{kb?.name || "知识库"}</h3>
      {err && <p style={{ color: "crimson" }}>{err}</p>}
      {msg && <p style={{ color: "green" }}>{msg}</p>}

      <section>
        <h4>添加来源</h4>
        <div>
          文件上传: <input type="file" onChange={onUpload} />
        </div>
        <form onSubmit={onIngestUrl} style={{ marginTop: 8 }}>
          网页链接:{" "}
          <input
            placeholder="https://…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            style={{ width: 320 }}
          />{" "}
          <button type="submit">摄入</button>
        </form>
      </section>

      <section>
        <h4>来源列表</h4>
        <ul>
          {sources.map((s) => (
            <li key={s.id}>
              {s.original_name} —{" "}
              <b style={{ color: s.status === "failed" ? "crimson" : "#333" }}>
                {s.status}
              </b>
              {s.error && <small style={{ color: "crimson" }}> ({s.error})</small>}
            </li>
          ))}
          {sources.length === 0 && <li style={{ color: "#888" }}>暂无</li>}
        </ul>
        <button onClick={refresh}>刷新状态</button>
      </section>

      <section>
        <h4>Wiki 页面</h4>
        <ul>
          {pages.map((p) => (
            <li key={p.slug}>
              <a href={`/kb/${id}/page/${encodeURIComponent(p.slug)}`}>{p.title}</a>{" "}
              <small style={{ color: "#888" }}>[{p.type}]</small>
            </li>
          ))}
          {pages.length === 0 && <li style={{ color: "#888" }}>暂无</li>}
        </ul>
        <a href={`${apiBase}/api/kb/${id}/export`}>导出为 Markdown zip</a>
      </section>

      <section>
        <h4>提问</h4>
        <form onSubmit={onQuery}>
          <input
            placeholder="向知识库提问…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            style={{ width: 400 }}
          />{" "}
          <button type="submit">提问</button>
        </form>
        {answer && (
          <pre style={{ whiteSpace: "pre-wrap", background: "#f6f6f6", padding: 8 }}>
            {answer}
          </pre>
        )}
      </section>

      <details>
        <summary>知识库 LLM 配置(owner)</summary>
        <form onSubmit={onSaveConfig} style={{ marginTop: 8 }}>
          <div>
            API Key:{" "}
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              required
            />
          </div>
          <div>
            Base URL(可选):{" "}
            <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </div>
          <div>
            Chat 模型:{" "}
            <input value={chatModel} onChange={(e) => setChatModel(e.target.value)} />
          </div>
          <div>
            Embedding 模型:{" "}
            <input value={embModel} onChange={(e) => setEmbModel(e.target.value)} />
          </div>
          <button type="submit">保存配置</button>
        </form>
      </details>

      <details>
        <summary>成员管理(owner)</summary>
        <form onSubmit={onAddMember} style={{ marginTop: 8 }}>
          <input
            placeholder="成员邮箱"
            value={memberEmail}
            onChange={(e) => setMemberEmail(e.target.value)}
            required
          />{" "}
          <select value={memberRole} onChange={(e) => setMemberRole(e.target.value)}>
            <option value="reader">reader</option>
            <option value="editor">editor</option>
          </select>{" "}
          <button type="submit">添加</button>
        </form>
      </details>
    </div>
  );
}
