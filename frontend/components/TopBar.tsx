"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearToken } from "@/lib/api";
import { useKb } from "@/lib/kb-context";
import { AddSourceDrawer } from "./AddSourceDrawer";
import { SettingsDrawer } from "./SettingsDrawer";

export function TopBar() {
  const { kbId, kb, kbs, role } = useKb();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const canEdit = role === "owner" || role === "editor";

  function logout() {
    clearToken();
    router.replace("/login");
  }

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-surface)] px-4">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="text-sm font-semibold tracking-tight text-[var(--color-ink)]"
        >
          SpaceWiki
        </Link>
        <span className="text-[var(--color-faint)]">/</span>

        {/* 知识库切换 */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-1 rounded px-2 py-1 text-sm text-[var(--color-ink)] hover:bg-[var(--color-bg)]"
          >
            <span className="max-w-[40vw] truncate">{kb?.name ?? "…"}</span>
            <span className="text-[var(--color-faint)]">▾</span>
          </button>
          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
                aria-hidden
              />
              <div className="absolute left-0 top-9 z-20 max-h-80 w-64 overflow-y-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] py-1 shadow-lg">
                {kbs.map((k) => (
                  <Link
                    key={k.id}
                    href={`/kb/${k.id}`}
                    onClick={() => setMenuOpen(false)}
                    className={`block truncate px-3 py-1.5 text-sm hover:bg-[var(--color-bg)] ${
                      k.id === kbId
                        ? "font-medium text-[var(--color-accent)]"
                        : "text-[var(--color-ink)]"
                    }`}
                  >
                    {k.name}
                  </Link>
                ))}
                <div className="my-1 border-t border-[var(--color-line)]" />
                <Link
                  href="/"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-1.5 text-sm text-[var(--color-muted)] hover:bg-[var(--color-bg)]"
                >
                  全部知识库…
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1">
        {canEdit && (
          <button
            onClick={() => setAddOpen(true)}
            className="rounded-md px-2.5 py-1 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-bg)]"
          >
            ＋ 添加
          </button>
        )}
        <button
          onClick={() => setSettingsOpen(true)}
          className="rounded-md px-2 py-1 text-[var(--color-muted)] hover:bg-[var(--color-bg)] hover:text-[var(--color-ink)]"
          aria-label="设置"
          title="设置"
        >
          ⚙
        </button>
        <button
          onClick={logout}
          className="rounded-md px-2 py-1 text-[var(--color-muted)] hover:bg-[var(--color-bg)] hover:text-[var(--color-ink)]"
          aria-label="退出"
          title="退出登录"
        >
          ⏻
        </button>
      </div>

      <AddSourceDrawer open={addOpen} onClose={() => setAddOpen(false)} />
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}
