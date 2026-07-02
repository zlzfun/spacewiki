"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useKb } from "@/lib/kb-context";
import type { Source } from "@/lib/types";
import { Button, ErrorText, Spinner, TextInput } from "@/components/ui";

const STATUS_LABEL: Record<Source["status"], string> = {
  pending: "处理中",
  extracted: "已提取",
  ingested: "已入库",
  failed: "失败",
};

export default function SourcesPage() {
  const { kbId, role, refreshPages } = useKb();
  const canEdit = role === "owner" || role === "editor";

  const [sources, setSources] = useState<Source[]>([]);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [loaded, setLoaded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      setSources(await api.listSources(kbId));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoaded(true);
    }
  }, [kbId]);

  useEffect(() => {
    load();
  }, [load]);

  // pending 时轮询,并刷新侧栏页面
  useEffect(() => {
    const hasPending = sources.some(
      (s) => s.status === "pending" || s.status === "extracted",
    );
    if (!hasPending) return;
    timer.current = setTimeout(async () => {
      await load();
      await refreshPages();
    }, 2500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [sources, load, refreshPages]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr("");
    setNote("");
    try {
      const r = await api.uploadFile(kbId, file);
      setNote(r.deduplicated ? "命中去重(未重复摄入)" : "已入队,开始摄入…");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    setErr("");
    setNote("");
    try {
      const r = await api.ingestUrl(kbId, url.trim());
      setUrl("");
      setNote(r.deduplicated ? "命中去重(未重复摄入)" : "已入队,开始摄入…");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    setErr("");
    try {
      await api.deleteSource(kbId, id);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-8 py-10">
      <header className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-faint)]">
          raw sources · 第一层
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">原始来源</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          不可变的原始资料层。<b>摄入(ingest)</b> 会把每个来源提取为纯文本,
          再由 LLM 依据 Schema 集成进 Wiki。原件按 SHA256 去重、永久保留。
        </p>
      </header>

      {canEdit && (
        <section className="mb-8 space-y-4 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            摄入 Ingest
          </p>
          <div className="space-y-1">
            <input
              type="file"
              onChange={onFile}
              disabled={busy}
              className="block w-full text-sm text-[var(--color-muted)] file:mr-3 file:rounded-md file:border file:border-[var(--color-line-strong)] file:bg-[var(--color-bg)] file:px-3 file:py-1.5 file:text-sm file:text-[var(--color-ink)]"
            />
            <p className="text-xs text-[var(--color-faint)]">
              支持 PDF / Word / PPT / Excel / 网页 / 纯文本
            </p>
          </div>
          <form onSubmit={onUrl} className="flex gap-2">
            <TextInput
              placeholder="https://… 网页链接"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={busy}
            />
            <Button type="submit" disabled={busy || !url.trim()}>
              摄入
            </Button>
          </form>
          {busy && <Spinner label="提交中…" />}
          {note && <p className="text-sm text-[var(--color-accent)]">{note}</p>}
          {err && <ErrorText>{err}</ErrorText>}
        </section>
      )}
      {!canEdit && err && <ErrorText>{err}</ErrorText>}

      <section>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
          来源列表 {sources.length > 0 && `(${sources.length})`}
        </p>
        {!loaded ? (
          <Spinner label="加载来源…" />
        ) : sources.length === 0 ? (
          <p className="text-sm text-[var(--color-faint)]">暂无来源。</p>
        ) : (
          <ul className="space-y-1.5">
            {sources.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <span className="block truncate" title={s.original_name}>
                    {s.original_name}
                  </span>
                  <span className="text-xs text-[var(--color-faint)]">
                    {s.kind === "url" ? "网页" : "文件"}
                    {s.mime ? ` · ${s.mime}` : ""}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <StatusPill status={s.status} error={s.error} />
                  {canEdit && (
                    <button
                      onClick={() => onDelete(s.id)}
                      className="text-xs text-[var(--color-faint)] hover:text-[var(--color-danger)]"
                    >
                      删除
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatusPill({
  status,
  error,
}: {
  status: Source["status"];
  error: string | null;
}) {
  const color =
    status === "failed"
      ? "text-[var(--color-danger)]"
      : status === "ingested"
        ? "text-[var(--color-accent)]"
        : "text-[var(--color-muted)]";
  return (
    <span className={`text-xs ${color}`} title={error ?? undefined}>
      {STATUS_LABEL[status]}
      {(status === "pending" || status === "extracted") && " …"}
    </span>
  );
}
