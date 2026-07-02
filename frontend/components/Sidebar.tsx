"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useKb } from "@/lib/kb-context";
import { PAGE_GROUPS, type PageSummary } from "@/lib/types";

export function Sidebar() {
  const { kbId, kb, pages, loading } = useKb();
  const pathname = usePathname();

  const base = `/kb/${kbId}`;
  const isWiki = pathname === base || pathname.startsWith(`${base}/page/`);
  const isSources = pathname === `${base}/sources`;
  const isSchema = pathname === `${base}/schema`;
  const isLint = pathname === `${base}/lint`;

  const grouped = PAGE_GROUPS.map((g) => ({
    label: g.label,
    items: pages.filter((p) => g.key.includes(p.type)),
  })).filter((g) => g.items.length > 0);

  return (
    <nav className="flex h-full w-60 shrink-0 flex-col border-r border-[var(--color-line)] bg-[var(--color-bg)]">
      <div className="border-b border-[var(--color-line)] px-4 py-3">
        <p className="truncate text-sm font-semibold" title={kb?.name}>
          {kb?.name ?? "…"}
        </p>
        <p className="text-xs text-[var(--color-faint)]">llm-wiki 工作台</p>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3">
        {/* 三层:raw sources / schema / wiki */}
        <p className="px-2 pb-1 text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--color-faint)]">
          三层
        </p>
        <ConceptItem href={`${base}/sources`} active={isSources} label="原始来源" sub="raw sources" />
        <ConceptItem href={`${base}/schema`} active={isSchema} label="Schema" sub="the schema" />
        <ConceptItem href={base} active={isWiki} label="Wiki" sub="the wiki" />

        {/* wiki 页面目录(仅在 wiki 视图下展开) */}
        {isWiki && (
          <div className="mb-3 mt-1 border-l border-[var(--color-line)] pl-2">
            {loading && pages.length === 0 && (
              <p className="px-2 py-1 text-xs text-[var(--color-faint)]">加载中…</p>
            )}
            {!loading && pages.length === 0 && (
              <p className="px-2 py-1 text-xs text-[var(--color-faint)]">
                还没有页面
              </p>
            )}
            {grouped.map((group) => (
              <div key={group.label} className="mb-3">
                <p className="px-2 pb-0.5 text-[0.68rem] font-medium uppercase tracking-wide text-[var(--color-faint)]">
                  {group.label}
                </p>
                <ul>
                  {group.items.map((p) => (
                    <PageItem
                      key={p.slug}
                      page={p}
                      kbId={kbId}
                      active={
                        pathname ===
                        `${base}/page/${encodeURIComponent(p.slug)}`
                      }
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* 维护:lint */}
        <p className="mt-4 px-2 pb-1 text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--color-faint)]">
          维护
        </p>
        <ConceptItem href={`${base}/lint`} active={isLint} label="Lint" sub="体检 · 断链/孤儿/陈旧" />
      </div>
    </nav>
  );
}

function ConceptItem({
  href,
  active,
  label,
  sub,
}: {
  href: string;
  active: boolean;
  label: string;
  sub: string;
}) {
  return (
    <Link
      href={href}
      className={`block rounded px-2 py-1.5 ${
        active
          ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
          : "text-[var(--color-ink)] hover:bg-[var(--color-line)]/60"
      }`}
    >
      <span className="block text-sm font-medium leading-tight">{label}</span>
      <span className="block text-[0.68rem] leading-tight text-[var(--color-faint)]">
        {sub}
      </span>
    </Link>
  );
}

function PageItem({
  page,
  kbId,
  active,
}: {
  page: PageSummary;
  kbId: string;
  active: boolean;
}) {
  return (
    <li>
      <Link
        href={`/kb/${kbId}/page/${encodeURIComponent(page.slug)}`}
        className={`block truncate rounded px-2 py-1 text-sm ${
          active
            ? "bg-[var(--color-accent-soft)] font-medium text-[var(--color-accent)]"
            : "text-[var(--color-ink)] hover:bg-[var(--color-line)]/60"
        }`}
        title={page.title}
      >
        {page.title}
      </Link>
    </li>
  );
}
