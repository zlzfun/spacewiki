"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "./api";
import type { Kb, PageSummary, Role } from "./types";

type KbContextValue = {
  kbId: string;
  kb: Kb | null;
  kbs: Kb[];
  pages: PageSummary[];
  role: Role | null;
  loading: boolean;
  error: string;
  refreshPages: () => Promise<void>;
  refreshKb: () => Promise<void>;
  refreshAll: () => Promise<void>;
  /** 把 wikilink 目标(标题或 slug)解析为已存在页面的 slug,未命中返回 null */
  resolveWikilink: (target: string) => string | null;
};

const KbContext = createContext<KbContextValue | null>(null);

export function KbProvider({
  kbId,
  children,
}: {
  kbId: string;
  children: ReactNode;
}) {
  const [kb, setKb] = useState<Kb | null>(null);
  const [kbs, setKbs] = useState<Kb[]>([]);
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshPages = useCallback(async () => {
    setPages(await api.listPages(kbId));
  }, [kbId]);

  const refreshKb = useCallback(async () => {
    setKb(await api.getKb(kbId));
  }, [kbId]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [kbData, kbList, pageList] = await Promise.all([
        api.getKb(kbId),
        api.listKbs(),
        api.listPages(kbId),
      ]);
      setKb(kbData);
      setKbs(kbList);
      setPages(pageList);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [kbId]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // 标题(小写)与 slug 双向索引,供 wikilink 解析
  const resolveWikilink = useMemo(() => {
    const byTitle = new Map<string, string>();
    const bySlug = new Set<string>();
    for (const p of pages) {
      byTitle.set(p.title.trim().toLowerCase(), p.slug);
      bySlug.add(p.slug);
    }
    return (target: string): string | null => {
      const t = target.trim();
      if (bySlug.has(t)) return t;
      return byTitle.get(t.toLowerCase()) ?? null;
    };
  }, [pages]);

  const value: KbContextValue = {
    kbId,
    kb,
    kbs,
    pages,
    role: kb?.my_role ?? null,
    loading,
    error,
    refreshPages,
    refreshKb,
    refreshAll,
    resolveWikilink,
  };

  return <KbContext.Provider value={value}>{children}</KbContext.Provider>;
}

export function useKb(): KbContextValue {
  const ctx = useContext(KbContext);
  if (!ctx) throw new Error("useKb 必须在 KbProvider 内使用");
  return ctx;
}
