"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useKb } from "@/lib/kb-context";
import type { LintReport } from "@/lib/types";
import { Button, ErrorText, Spinner } from "@/components/ui";

export default function LintPage() {
  const { kbId } = useKb();
  const [report, setReport] = useState<LintReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = useCallback(async () => {
    setBusy(true);
    setErr("");
    try {
      setReport(await api.lint(kbId));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [kbId]);

  useEffect(() => {
    run();
  }, [run]);

  const total = report
    ? report.broken_links.length +
      report.orphans.length +
      report.stale.length +
      report.thin.length
    : 0;

  return (
    <div className="mx-auto max-w-3xl px-8 py-10">
      <header className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-faint)]">
          lint · 维护
        </p>
        <div className="mt-1 flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight">体检</h1>
          <Button variant="outline" onClick={run} disabled={busy}>
            {busy ? "检查中…" : "重新检查"}
          </Button>
        </div>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          对 Wiki 做结构性体检:断链、孤儿页、陈旧页、单薄页。只读、不调用 LLM。
        </p>
      </header>

      {busy && !report && <Spinner label="检查中…" />}
      {err && <ErrorText>{err}</ErrorText>}

      {report && (
        <div className="space-y-6">
          <p className="text-sm text-[var(--color-muted)]">
            共 {report.page_count} 个页面 ·{" "}
            {total === 0 ? (
              <span className="text-[var(--color-accent)]">未发现问题 ✓</span>
            ) : (
              <span>发现 {total} 处待处理</span>
            )}
          </p>

          <Category
            title="断链"
            hint="[[wikilink]] 指向了本库不存在的页面"
            count={report.broken_links.length}
          >
            {report.broken_links.map((b, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <Link
                  href={`/kb/${kbId}/page/${encodeURIComponent(b.from_slug)}`}
                  className="text-[var(--color-accent)] hover:underline"
                >
                  {b.from_title}
                </Link>
                <span className="text-[var(--color-faint)]">→</span>
                <span className="rounded bg-[var(--color-bg)] px-1.5 py-0.5 text-xs text-[var(--color-danger)]">
                  [[{b.target}]]
                </span>
              </li>
            ))}
          </Category>

          <Category
            title="孤儿页"
            hint="没有任何其它页面链接到它"
            count={report.orphans.length}
          >
            {report.orphans.map((p) => (
              <PageLi key={p.slug} kbId={kbId} slug={p.slug} title={p.title} />
            ))}
          </Category>

          <Category
            title="陈旧页"
            hint="超过 30 天未更新"
            count={report.stale.length}
          >
            {report.stale.map((p) => (
              <li key={p.slug} className="flex items-center gap-2 text-sm">
                <Link
                  href={`/kb/${kbId}/page/${encodeURIComponent(p.slug)}`}
                  className="text-[var(--color-accent)] hover:underline"
                >
                  {p.title}
                </Link>
                <span className="text-xs text-[var(--color-faint)]">
                  {p.days} 天前
                </span>
              </li>
            ))}
          </Category>

          <Category
            title="单薄页"
            hint="正文过短(少于 200 字符)"
            count={report.thin.length}
          >
            {report.thin.map((p) => (
              <PageLi key={p.slug} kbId={kbId} slug={p.slug} title={p.title} />
            ))}
          </Category>
        </div>
      )}
    </div>
  );
}

function Category({
  title,
  hint,
  count,
  children,
}: {
  title: string;
  hint: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-1 flex items-baseline gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span
          className={`text-xs ${count > 0 ? "text-[var(--color-danger)]" : "text-[var(--color-faint)]"}`}
        >
          {count}
        </span>
        <span className="text-xs text-[var(--color-faint)]">· {hint}</span>
      </div>
      {count === 0 ? (
        <p className="text-sm text-[var(--color-faint)]">✓ 无</p>
      ) : (
        <ul className="space-y-1">{children}</ul>
      )}
    </section>
  );
}

function PageLi({
  kbId,
  slug,
  title,
}: {
  kbId: string;
  slug: string;
  title: string;
}) {
  return (
    <li className="text-sm">
      <Link
        href={`/kb/${kbId}/page/${encodeURIComponent(slug)}`}
        className="text-[var(--color-accent)] hover:underline"
      >
        {title}
      </Link>
    </li>
  );
}
