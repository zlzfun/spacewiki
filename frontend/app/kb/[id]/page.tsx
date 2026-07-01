"use client";

import { useEffect } from "react";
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
            ? "点右上角「＋ 添加」上传文件或提交网页链接,LLM 会自动构建互链的 wiki。"
            : "等待具有编辑权限的成员添加来源后,这里就会出现内容。"
        }
      />
    </div>
  );
}
