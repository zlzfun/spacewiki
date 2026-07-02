"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useKb } from "@/lib/kb-context";
import { Button, ErrorText } from "@/components/ui";

const PLACEHOLDER = `例如(自由文本,会作为约定注入摄入时的系统提示):

- 页面类型:除默认的 实体/概念/来源 外,增加 "决策(decision)" 与 "术语(glossary)" 两类。
- 命名:实体页标题用「中文(English)」双语。
- 语气:正文用简体中文、客观中立,避免第一人称。
- 结构:概念页固定包含「定义 / 关键要点 / 相关实体」三个小节。
- 链接:首次出现的实体和概念都要用 [[wikilink]] 链接。`;

export default function SchemaPage() {
  const { kb, role, refreshKb } = useKb();
  const isOwner = role === "owner";

  const [value, setValue] = useState("");
  const [saved, setSaved] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // kb 载入后同步初值
  useEffect(() => {
    if (kb) {
      const v = kb.schema_config ?? "";
      setValue(v);
      setSaved(v);
    }
  }, [kb]);

  async function save() {
    if (!kb) return;
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      await api.updateKb(kb.id, { schema_config: value });
      setSaved(value);
      setDirty(false);
      setMsg("已保存,将在下次摄入时生效");
      await refreshKb();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-8 py-10">
      <header className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-faint)]">
          the schema · 第二层
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Schema</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          本知识库的组织约定 —— 页面类型、命名、结构、语气与链接规则。
          它会在 <b>摄入(ingest)</b> 时注入 LLM 的系统提示,决定 Wiki 如何生长。
          留空则使用默认约定(实体 / 概念 / 来源分页)。
        </p>
      </header>

      <textarea
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setDirty(e.target.value !== saved);
          setMsg("");
        }}
        disabled={!isOwner || busy}
        placeholder={PLACEHOLDER}
        spellCheck={false}
        className="h-80 w-full resize-y rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface)] p-4 font-mono text-sm leading-relaxed outline-none focus:border-[var(--color-accent)] disabled:opacity-70"
      />

      <div className="mt-3 flex items-center gap-3">
        {isOwner ? (
          <>
            <Button onClick={save} disabled={busy || !dirty}>
              {busy ? "保存中…" : "保存"}
            </Button>
            {dirty && (
              <span className="text-xs text-[var(--color-faint)]">未保存的改动</span>
            )}
            {msg && <span className="text-sm text-[var(--color-accent)]">{msg}</span>}
          </>
        ) : (
          <span className="text-sm text-[var(--color-faint)]">
            仅知识库所有者可编辑 Schema。
          </span>
        )}
      </div>
      {err && (
        <div className="mt-2">
          <ErrorText>{err}</ErrorText>
        </div>
      )}
    </div>
  );
}
