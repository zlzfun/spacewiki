"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useKb } from "@/lib/kb-context";
import { Empty } from "@/components/ui";

export default function KbHome() {
  const { kbId, pages, loading, role } = useKb();
  const router = useRouter();

  // 有总览页则直接进入,保持“进库即阅读”
  const landing =
    pages.find((p) => p.type === "index") ??
    pages.find((p) => p.type === "overview");

  useEffect(() => {
    if (landing) {
      router.replace(`/kb/${kbId}/page/${encodeURIComponent(landing.slug)}`);
    }
  }, [landing, kbId, router]);

  if (landing) return null;
  if (loading) return null;

  const canEdit = role === "owner" || role === "editor";
  return (
    <div className="flex h-full items-center justify-center">
      <Empty
        title="这个知识库还没有页面"
        hint={
          canEdit
            ? "到「原始来源」摄入(ingest)文件或网页链接,LLM 会依据 Schema 自动构建互链的 wiki。"
            : "等待具有编辑权限的成员摄入来源后,这里就会出现内容。"
        }
      >
        {canEdit && (
          <Link
            href={`/kb/${kbId}/sources`}
            className="mt-2 rounded-md bg-[var(--color-ink)] px-3 py-1.5 text-sm font-medium text-white hover:bg-black"
          >
            前往摄入
          </Link>
        )}
      </Empty>
    </div>
  );
}
