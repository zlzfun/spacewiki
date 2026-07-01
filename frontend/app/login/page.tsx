"use client";

import { useState } from "react";
import { api, setToken } from "@/lib/api";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      const res =
        mode === "login"
          ? await api.login(email, password)
          : await api.register(email, name, password);
      setToken(res.access_token);
      location.href = "/";
    } catch (e) {
      setErr(String(e));
    }
  }

  return (
    <div>
      <h3>{mode === "login" ? "登录" : "注册"}</h3>
      {err && <p style={{ color: "crimson" }}>{err}</p>}
      <form onSubmit={submit}>
        <div>
          <input
            type="email"
            placeholder="邮箱"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        {mode === "register" && (
          <div>
            <input
              placeholder="昵称"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
        )}
        <div>
          <input
            type="password"
            placeholder="密码(至少 8 位)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit">{mode === "login" ? "登录" : "注册"}</button>
      </form>
      <p>
        <button
          onClick={() => setMode(mode === "login" ? "register" : "login")}
          style={{ marginTop: "0.5rem" }}
        >
          切换到{mode === "login" ? "注册" : "登录"}
        </button>
      </p>
    </div>
  );
}
