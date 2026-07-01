"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useKb } from "@/lib/kb-context";
import type { Source } from "@/lib/types";
import { Drawer } from "./Drawer";
import { Button, ErrorText, Spinner, TextInput } from "./ui";

const STATUS_LABEL: Record<Source["status"], string> = {
  pending: "处理中",
  extracted: "已提取",
  ingested: "已入库",
  failed: "失败",
};

export function AddSourceDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { kbId, refreshPages } = useKb();
  const [sources, setSources] = useState<Source[]>([]);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      setSources(await api.listSources(kbId));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [kbId]);

  // 打开时加载,pending 时轮询
  useEffect(() => {
    if (!open) return;
    load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const hasPending = sources.some(
      (s) => s.status === "pending" || s.status === "extracted",
    );
    if (!hasPending) return;
    timer.current = setTimeout(async () => {
      await load();
      await refreshPages();
    }, 2500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [open, sources, load, refreshPages]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr("");
    setNote("");
    try {
      const r = await api.uploadFile(kbId, file);
      setNote(r.deduplicated ? "命中去重(未重复摄入)" : "已入队,开始处理…");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true);
    setErr("");
    setNote("");
    try {
      const r = await api.ingestUrl(kbId, url.trim());
      setUrl("");
      setNote(r.deduplicated ? "命中去重(未重复摄入)" : "已入队,开始处理…");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title="添加来源">
      <div className="space-y-6">
        <section className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            上传文件
          </label>
          <input
            type="file"
            onChange={onFile}
            disabled={busy}
            className="block w-full text-sm text-[var(--color-muted)] file:mr-3 file:rounded-md file:border file:border-[var(--color-line-strong)] file:bg-[var(--color-bg)] file:px-3 file:py-1.5 file:text-sm file:text-[var(--color-ink)]"
          />
          <p className="text-xs text-[var(--color-faint)]">
            支持 PDF / Word / PPT / Excel / 网页 / 纯文本
          </p>
        </section>

        <form onSubmit={onUrl} className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            网页链接
          </label>
          <div className="flex gap-2">
            <TextInput
              placeholder="https://…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={busy}
            />
            <Button type="submit" disabled={busy || !url.trim()}>
              摄入
            </Button>
          </div>
        </form>

        {busy && <Spinner label="提交中…" />}
        {note && <p className="text-sm text-[var(--color-accent)]">{note}</p>}
        {err && <ErrorText>{err}</ErrorText>}

        <section>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            来源列表
          </p>
          <ul className="space-y-1.5">
            {sources.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-md border border-[var(--color-line)] px-3 py-1.5 text-sm"
              >
                <span className="min-w-0 truncate" title={s.original_name}>
                  {s.original_name}
                </span>
                <StatusPill status={s.status} error={s.error} />
              </li>
            ))}
            {sources.length === 0 && (
              <li className="text-sm text-[var(--color-faint)]">暂无来源</li>
            )}
          </ul>
        </section>
      </div>
    </Drawer>
  );
}

function StatusPill({
  status,
  error,
}: {
  status: Source["status"];
  error: string | null;
}) {
  const color =
    status === "failed"
      ? "text-[var(--color-danger)]"
      : status === "ingested"
        ? "text-[var(--color-accent)]"
        : "text-[var(--color-muted)]";
  return (
    <span className={`shrink-0 text-xs ${color}`} title={error ?? undefined}>
      {STATUS_LABEL[status]}
      {(status === "pending" || status === "extracted") && " …"}
    </span>
  );
}
