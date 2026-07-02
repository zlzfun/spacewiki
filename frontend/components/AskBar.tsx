"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useKb } from "@/lib/kb-context";
import { Markdown } from "./Markdown";
import { ErrorText, Spinner } from "./ui";

export function AskBar() {
  const { kbId, pages, refreshPages } = useKb();
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [save, setSave] = useState(false);

  const titleOf = (slug: string) =>
    pages.find((p) => p.slug === slug)?.title ?? slug;

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setLoading(true);
    setErr("");
    setAnswer(null);
    setSources([]);
    try {
      const r = await api.query(kbId, q.trim(), save);
      setAnswer(r.answer);
      setSources(r.source_slugs);
      if (save) await refreshPages();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function dismiss() {
    setAnswer(null);
    setErr("");
    setSources([]);
  }

  const showSheet = loading || answer !== null || err !== "";

  return (
    <div className="relative shrink-0">
      {/* 答案 sheet:从提问条上方浮出 */}
      {showSheet && (
        <div className="absolute inset-x-0 bottom-full mx-auto mb-2 max-h-[55vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-6 py-5 shadow-xl">
          <div className="mb-3 flex items-start justify-between gap-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
              回答
            </p>
            <button
              onClick={dismiss}
              className="text-[var(--color-faint)] hover:text-[var(--color-ink)]"
              aria-label="关闭"
            >
              ✕
            </button>
          </div>
          {loading && <Spinner label="思考中…" />}
          {err && <ErrorText>{err}</ErrorText>}
          {answer !== null && <Markdown content={answer} />}
          {sources.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-line)] pt-3">
              <span className="text-xs text-[var(--color-faint)]">来源</span>
              {sources.map((slug) => (
                <Link
                  key={slug}
                  href={`/kb/${kbId}/page/${encodeURIComponent(slug)}`}
                  onClick={dismiss}
                  className="rounded-full border border-[var(--color-line-strong)] px-2.5 py-0.5 text-xs text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
                >
                  {titleOf(slug)}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 常驻提问条 */}
      <form
        onSubmit={ask}
        className="flex items-center gap-2 border-t border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-3"
      >
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2">
          <span
            className="hidden shrink-0 text-xs font-medium uppercase tracking-wide text-[var(--color-faint)] sm:block"
            title="query · 向知识库提问"
          >
            Query
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="向本知识库提问…"
            className="flex-1 rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-bg)] px-4 py-2 text-sm outline-none placeholder:text-[var(--color-faint)] focus:border-[var(--color-accent)]"
          />
          <label
            className="flex cursor-pointer items-center gap-1 text-xs text-[var(--color-faint)]"
            title="把这次问答保存为一个 wiki 页面"
          >
            <input
              type="checkbox"
              checked={save}
              onChange={(e) => setSave(e.target.checked)}
            />
            存为页面
          </label>
          <button
            type="submit"
            disabled={loading || !q.trim()}
            className="rounded-lg bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black disabled:opacity-40"
          >
            提问
          </button>
        </div>
      </form>
    </div>
  );
}
