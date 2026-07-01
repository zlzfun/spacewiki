"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { PageDetail, PageType } from "@/lib/types";
import { Markdown } from "@/components/Markdown";
import { ErrorText, Spinner } from "@/components/ui";

const TYPE_LABEL: Record<PageType, string> = {
  index: "总览",
  overview: "总览",
  concept: "概念",
  entity: "实体",
  source: "来源",
  log: "日志",
};

export default function PageReader({
  params,
}: {
  params: Promise<{ id: string; slug: string }>;
}) {
  const { id, slug } = use(params);
  const decoded = decodeURIComponent(slug);
  const [page, setPage] = useState<PageDetail | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    setPage(null);
    setErr("");
    api
      .getPage(id, decoded)
      .then(setPage)
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, [id, decoded]);

  if (err) {
    return (
      <div className="mx-auto max-w-3xl px-8 py-10">
        <ErrorText>{err}</ErrorText>
      </div>
    );
  }
  if (!page) {
    return (
      <div className="mx-auto max-w-3xl px-8 py-10">
        <Spinner label="加载页面…" />
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-3xl px-8 py-10">
      <div className="mb-6">
        <span className="text-xs font-medium uppercase tracking-wide text-[var(--color-faint)]">
          {TYPE_LABEL[page.type]}
        </span>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)]">
          {page.title}
        </h1>
      </div>

      <Markdown content={page.content} />

      {page.backlinks.length > 0 && (
        <footer className="mt-12 border-t border-[var(--color-line)] pt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            反向链接
          </p>
          <div className="flex flex-wrap gap-2">
            {page.backlinks.map((b) => (
              <Link
                key={b.slug}
                href={`/kb/${id}/page/${encodeURIComponent(b.slug)}`}
                className="rounded-full border border-[var(--color-line-strong)] px-2.5 py-0.5 text-xs text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
              >
                {b.title}
              </Link>
            ))}
          </div>
        </footer>
      )}

      {page.source_ids.length > 0 && (
        <p className="mt-6 text-xs text-[var(--color-faint)]">
          综合自 {page.source_ids.length} 个来源
        </p>
      )}
    </article>
  );
}
