"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useKb } from "@/lib/kb-context";
import { PAGE_GROUPS, type PageSummary } from "@/lib/types";

export function Sidebar() {
  const { kbId, kb, pages, loading } = useKb();
  const pathname = usePathname();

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
        <p className="text-xs text-[var(--color-faint)]">
          {pages.length} 个页面
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3">
        {loading && pages.length === 0 && (
          <p className="px-2 text-xs text-[var(--color-faint)]">加载中…</p>
        )}
        {!loading && pages.length === 0 && (
          <p className="px-2 text-xs text-[var(--color-faint)]">
            还没有页面
          </p>
        )}
        {grouped.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="px-2 pb-1 text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--color-faint)]">
              {group.label}
            </p>
            <ul>
              {group.items.map((p) => (
                <SidebarItem
                  key={p.slug}
                  page={p}
                  kbId={kbId}
                  active={pathname === `/kb/${kbId}/page/${encodeURIComponent(p.slug)}`}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

function SidebarItem({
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
