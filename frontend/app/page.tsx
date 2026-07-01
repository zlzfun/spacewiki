"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, clearToken, getToken } from "@/lib/api";
import type { Kb } from "@/lib/types";
import { Button, ErrorText, Spinner, TextInput } from "@/components/ui";

export default function Home() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [kbs, setKbs] = useState<Kb[]>([]);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");

  async function refresh() {
    try {
      setKbs(await api.listKbs());
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    refresh().finally(() => setReady(true));
  }, [router]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setErr("");
    try {
      const kb = await api.createKb(name.trim(), desc.trim(), false);
      router.push(`/kb/${kb.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setCreating(false);
    }
  }

  function logout() {
    clearToken();
    router.replace("/login");
  }

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner label="加载中…" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="flex h-12 items-center justify-between border-b border-[var(--color-line)] bg-[var(--color-surface)] px-5">
        <span className="text-sm font-semibold tracking-tight">SpaceWiki</span>
        <button
          onClick={logout}
          className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]"
        >
          退出
        </button>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="mb-6 text-lg font-semibold">我的知识库</h1>
        {err && <ErrorText>{err}</ErrorText>}

        <ul className="space-y-2">
          {kbs.map((kb) => (
            <li key={kb.id}>
              <Link
                href={`/kb/${kb.id}`}
                className="flex items-center justify-between rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-3 transition hover:border-[var(--color-line-strong)]"
              >
                <span className="min-w-0">
                  <span className="font-medium">{kb.name}</span>
                  {kb.description && (
                    <span className="block truncate text-sm text-[var(--color-muted)]">
                      {kb.description}
                    </span>
                  )}
                </span>
                <span className="shrink-0 rounded-full bg-[var(--color-bg)] px-2 py-0.5 text-xs text-[var(--color-faint)]">
                  {kb.my_role}
                </span>
              </Link>
            </li>
          ))}
          {kbs.length === 0 && (
            <li className="text-sm text-[var(--color-faint)]">
              还没有知识库,创建第一个开始。
            </li>
          )}
        </ul>

        <form
          onSubmit={create}
          className="mt-8 space-y-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            新建知识库
          </p>
          <TextInput
            placeholder="名称"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <TextInput
            placeholder="描述(可选)"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <Button type="submit" disabled={creating || !name.trim()}>
            {creating ? "创建中…" : "创建"}
          </Button>
        </form>
      </main>
    </div>
  );
}
