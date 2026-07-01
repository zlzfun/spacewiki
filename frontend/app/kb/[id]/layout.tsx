"use client";

import { use, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getToken } from "@/lib/api";
import { KbProvider, useKb } from "@/lib/kb-context";
import { AskBar } from "@/components/AskBar";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { ErrorText, Spinner } from "@/components/ui";

export default function KbLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: ReactNode;
}) {
  const { id } = use(params);
  const router = useRouter();

  useEffect(() => {
    if (!getToken()) router.replace("/login");
  }, [router]);

  return (
    <KbProvider kbId={id}>
      <Shell>{children}</Shell>
    </KbProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { loading, error, kb } = useKb();

  if (error) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3">
        <ErrorText>{error}</ErrorText>
        <a href="/" className="text-sm text-[var(--color-accent)]">
          ← 返回知识库列表
        </a>
      </div>
    );
  }

  if (loading && !kb) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner label="加载知识库…" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 overflow-y-auto">{children}</main>
          <AskBar />
        </div>
      </div>
    </div>
  );
}
