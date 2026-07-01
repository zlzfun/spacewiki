"use client";

import { useEffect, useState } from "react";
import { api, clearToken, getToken } from "@/lib/api";

type Kb = { id: string; name: string; description: string | null; my_role: string };

export default function Home() {
  const [authed, setAuthed] = useState(false);
  const [kbs, setKbs] = useState<Kb[]>([]);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [err, setErr] = useState("");

  async function refresh() {
    try {
      const list = await api.listKbs();
      setKbs(list);
    } catch (e) {
      setErr(String(e));
    }
  }

  useEffect(() => {
    if (getToken()) {
      setAuthed(true);
      refresh();
    }
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api.createKb(name, desc, false);
      setName("");
      setDesc("");
      refresh();
    } catch (e) {
      setErr(String(e));
    }
  }

  if (!authed) {
    return (
      <p>
        请先 <a href="/login">登录 / 注册</a>。
      </p>
    );
  }

  return (
    <div>
      <div style={{ float: "right" }}>
        <button
          onClick={() => {
            clearToken();
            location.reload();
          }}
        >
          退出
        </button>
      </div>
      <h3>我的知识库</h3>
      {err && <p style={{ color: "crimson" }}>{err}</p>}
      <ul>
        {kbs.map((kb) => (
          <li key={kb.id}>
            <a href={`/kb/${kb.id}`}>{kb.name}</a>{" "}
            <small style={{ color: "#888" }}>[{kb.my_role}]</small>
          </li>
        ))}
        {kbs.length === 0 && <li style={{ color: "#888" }}>暂无,请创建</li>}
      </ul>

      <h4>创建知识库</h4>
      <form onSubmit={create}>
        <input
          placeholder="名称"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />{" "}
        <input
          placeholder="描述(可选)"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />{" "}
        <button type="submit">创建</button>
      </form>
    </div>
  );
}
