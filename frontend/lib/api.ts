"use client";

const BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("token");
}

export function setToken(token: string) {
  window.localStorage.setItem("token", token);
}

export function clearToken() {
  window.localStorage.removeItem("token");
}

async function handle(res: Response) {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || JSON.stringify(body);
    } catch {
      /* ignore */
    }
    throw new Error(`${res.status}: ${detail}`);
  }
  const ct = res.headers.get("content-type") || "";
  return ct.includes("application/json") ? res.json() : res.blob();
}

function authHeaders(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

export const api = {
  async register(email: string, display_name: string, password: string) {
    return handle(
      await fetch(`${BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, display_name, password }),
      }),
    );
  },

  async login(email: string, password: string) {
    // OAuth2 密码表单:username 承载邮箱
    const form = new URLSearchParams();
    form.set("username", email);
    form.set("password", password);
    return handle(
      await fetch(`${BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }),
    );
  },

  async me() {
    return handle(await fetch(`${BASE}/api/auth/me`, { headers: authHeaders() }));
  },

  async listKbs() {
    return handle(await fetch(`${BASE}/api/kb`, { headers: authHeaders() }));
  },

  async createKb(name: string, description: string, is_public: boolean) {
    return handle(
      await fetch(`${BASE}/api/kb`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ name, description, is_public }),
      }),
    );
  },

  async getKb(id: string) {
    return handle(await fetch(`${BASE}/api/kb/${id}`, { headers: authHeaders() }));
  },

  async listSources(kbId: string) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/sources`, { headers: authHeaders() }),
    );
  },

  async uploadFile(kbId: string, file: File) {
    const fd = new FormData();
    fd.append("file", file);
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/sources/file`, {
        method: "POST",
        headers: authHeaders(),
        body: fd,
      }),
    );
  },

  async ingestUrl(kbId: string, url: string) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/sources/url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ url }),
      }),
    );
  },

  async listPages(kbId: string) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/pages`, { headers: authHeaders() }),
    );
  },

  async getPage(kbId: string, slug: string) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/pages/${slug}`, {
        headers: authHeaders(),
      }),
    );
  },

  async query(kbId: string, question: string) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ question }),
      }),
    );
  },

  async setLlmConfig(kbId: string, cfg: Record<string, unknown>) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/llm-config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(cfg),
      }),
    );
  },

  async addMember(kbId: string, email: string, role: string) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ email, role }),
      }),
    );
  },

  async listMembers(kbId: string) {
    return handle(
      await fetch(`${BASE}/api/kb/${kbId}/members`, { headers: authHeaders() }),
    );
  },
};
