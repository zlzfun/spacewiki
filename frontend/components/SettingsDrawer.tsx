"use client";

import { useCallback, useEffect, useState } from "react";
import { api, exportUrl } from "@/lib/api";
import { useKb } from "@/lib/kb-context";
import type { LlmConfig, Member, Role } from "@/lib/types";
import { Drawer } from "./Drawer";
import { Button, ErrorText, TextInput } from "./ui";

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

export function SettingsDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { kbId, kb, role } = useKb();
  const isOwner = role === "owner";

  return (
    <Drawer open={open} onClose={onClose} title="设置">
      <div className="space-y-8">
        {isOwner && open && <LlmSection kbId={kbId} />}
        {isOwner && open && <MembersSection kbId={kbId} />}

        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            导出
          </p>
          <a href={exportUrl(kbId)}>
            <Button variant="outline" type="button">
              导出为 Markdown（.zip）
            </Button>
          </a>
        </section>

        <section className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
            存储用量
          </p>
          <p className="text-sm text-[var(--color-muted)]">
            已用 {fmtBytes(kb?.storage_used ?? 0)}
          </p>
        </section>
      </div>
    </Drawer>
  );
}

function LlmSection({ kbId }: { kbId: string }) {
  const [cfg, setCfg] = useState<LlmConfig>(null);
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [chatModel, setChatModel] = useState("gpt-4o-mini");
  const [embModel, setEmbModel] = useState("text-embedding-3-small");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const c = await api.getLlmConfig(kbId);
      setCfg(c);
      if (c) {
        setBaseUrl(c.base_url ?? "");
        setChatModel(c.chat_model);
        setEmbModel(c.embedding_model);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [kbId]);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api.setLlmConfig(kbId, {
        base_url: baseUrl || null,
        chat_model: chatModel,
        embedding_model: embModel,
        api_key: apiKey,
      });
      setApiKey("");
      setMsg("已保存");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
          知识库 LLM
        </p>
        <span className="text-xs text-[var(--color-faint)]">
          {cfg?.has_api_key ? "已配置" : "未配置"}
        </span>
      </div>
      <form onSubmit={save} className="space-y-2">
        <TextInput
          type="password"
          placeholder={cfg?.has_api_key ? "API Key(留空则不改)" : "API Key"}
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          required={!cfg?.has_api_key}
        />
        <TextInput
          placeholder="Base URL(可选)"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
        />
        <TextInput
          placeholder="Chat 模型"
          value={chatModel}
          onChange={(e) => setChatModel(e.target.value)}
        />
        <TextInput
          placeholder="Embedding 模型"
          value={embModel}
          onChange={(e) => setEmbModel(e.target.value)}
        />
        <div className="flex items-center gap-3">
          <Button type="submit">保存</Button>
          {msg && <span className="text-sm text-[var(--color-accent)]">{msg}</span>}
        </div>
        {err && <ErrorText>{err}</ErrorText>}
      </form>
    </section>
  );
}

function MembersSection({ kbId }: { kbId: string }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("reader");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      setMembers(await api.listMembers(kbId));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [kbId]);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api.addMember(kbId, email, role);
      setEmail("");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function changeRole(userId: string, r: Role) {
    setErr("");
    try {
      await api.updateMember(kbId, userId, r);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function remove(userId: string) {
    setErr("");
    try {
      await api.removeMember(kbId, userId);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <section className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-faint)]">
        成员
      </p>
      <ul className="space-y-1.5">
        {members.map((m) => (
          <li
            key={m.user_id}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <span className="min-w-0 truncate" title={m.email}>
              {m.display_name}
              <span className="text-[var(--color-faint)]"> · {m.email}</span>
            </span>
            {m.role === "owner" ? (
              <span className="shrink-0 text-xs text-[var(--color-faint)]">
                所有者
              </span>
            ) : (
              <span className="flex shrink-0 items-center gap-1">
                <select
                  value={m.role}
                  onChange={(e) => changeRole(m.user_id, e.target.value as Role)}
                  className="rounded border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-1.5 py-0.5 text-xs"
                >
                  <option value="reader">reader</option>
                  <option value="editor">editor</option>
                </select>
                <button
                  onClick={() => remove(m.user_id)}
                  className="text-xs text-[var(--color-faint)] hover:text-[var(--color-danger)]"
                  aria-label="移除成员"
                >
                  移除
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={add} className="flex gap-2">
        <TextInput
          type="email"
          placeholder="成员邮箱"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
          className="rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-2 text-sm"
        >
          <option value="reader">reader</option>
          <option value="editor">editor</option>
        </select>
        <Button type="submit">添加</Button>
      </form>
      {err && <ErrorText>{err}</ErrorText>}
    </section>
  );
}
