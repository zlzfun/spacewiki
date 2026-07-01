"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, setToken } from "@/lib/api";
import { Button, ErrorText, TextInput } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const res =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(email, name, password);
      setToken(res.access_token);
      router.replace("/");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-xl font-semibold tracking-tight">SpaceWiki</h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            平台化 LLM-Wiki · 极简阅读器
          </p>
        </div>

        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-6 shadow-sm">
          <div className="mb-4 flex gap-4 text-sm">
            <button
              onClick={() => setMode("login")}
              className={
                mode === "login"
                  ? "font-semibold text-[var(--color-ink)]"
                  : "text-[var(--color-faint)]"
              }
            >
              登录
            </button>
            <button
              onClick={() => setMode("register")}
              className={
                mode === "register"
                  ? "font-semibold text-[var(--color-ink)]"
                  : "text-[var(--color-faint)]"
              }
            >
              注册
            </button>
          </div>

          <form onSubmit={submit} className="space-y-3">
            <TextInput
              type="email"
              placeholder="邮箱"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            {mode === "register" && (
              <TextInput
                placeholder="昵称"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            )}
            <TextInput
              type="password"
              placeholder="密码(至少 8 位)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {err && <ErrorText>{err}</ErrorText>}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "请稍候…" : mode === "login" ? "登录" : "注册"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
