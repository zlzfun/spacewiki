"use client";

import type {
  IngestAccepted,
  Kb,
  LintReport,
  LlmConfig,
  LlmConfigInput,
  Member,
  PageDetail,
  PageSummary,
  QueryResponse,
  Role,
  Source,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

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

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || JSON.stringify(body);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get("content-type") || "";
  return (ct.includes("application/json") ? res.json() : res.blob()) as Promise<T>;
}

function authHeaders(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function jsonHeaders(): Record<string, string> {
  return { "Content-Type": "application/json", ...authHeaders() };
}

export function exportUrl(kbId: string): string {
  return `${API_BASE}/api/kb/${kbId}/export`;
}

export const api = {
  // ---- auth ----
  async register(email: string, display_name: string, password: string) {
    return handle<{ access_token: string }>(
      await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, display_name, password }),
      }),
    );
  },

  async login(email: string, password: string) {
    const form = new URLSearchParams();
    form.set("username", email);
    form.set("password", password);
    return handle<{ access_token: string }>(
      await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }),
    );
  },

  async me() {
    return handle<{ id: string; email: string; display_name: string }>(
      await fetch(`${API_BASE}/api/auth/me`, { headers: authHeaders() }),
    );
  },

  // ---- knowledge bases ----
  async listKbs() {
    return handle<Kb[]>(
      await fetch(`${API_BASE}/api/kb`, { headers: authHeaders() }),
    );
  },

  async createKb(name: string, description: string, is_public: boolean) {
    return handle<Kb>(
      await fetch(`${API_BASE}/api/kb`, {
        method: "POST",
        headers: jsonHeaders(),
        body: JSON.stringify({ name, description, is_public }),
      }),
    );
  },

  async getKb(id: string) {
    return handle<Kb>(
      await fetch(`${API_BASE}/api/kb/${id}`, { headers: authHeaders() }),
    );
  },

  async updateKb(id: string, patch: Partial<Pick<Kb, "name" | "description" | "is_public" | "schema_config">>) {
    return handle<Kb>(
      await fetch(`${API_BASE}/api/kb/${id}`, {
        method: "PATCH",
        headers: jsonHeaders(),
        body: JSON.stringify(patch),
      }),
    );
  },

  async lint(kbId: string) {
    return handle<LintReport>(
      await fetch(`${API_BASE}/api/kb/${kbId}/lint`, { headers: authHeaders() }),
    );
  },

  // ---- sources ----
  async listSources(kbId: string) {
    return handle<Source[]>(
      await fetch(`${API_BASE}/api/kb/${kbId}/sources`, {
        headers: authHeaders(),
      }),
    );
  },

  async getSource(kbId: string, srcId: string) {
    return handle<Source>(
      await fetch(`${API_BASE}/api/kb/${kbId}/sources/${srcId}`, {
        headers: authHeaders(),
      }),
    );
  },

  async uploadFile(kbId: string, file: File) {
    const fd = new FormData();
    fd.append("file", file);
    return handle<IngestAccepted>(
      await fetch(`${API_BASE}/api/kb/${kbId}/sources/file`, {
        method: "POST",
        headers: authHeaders(),
        body: fd,
      }),
    );
  },

  async ingestUrl(kbId: string, url: string) {
    return handle<IngestAccepted>(
      await fetch(`${API_BASE}/api/kb/${kbId}/sources/url`, {
        method: "POST",
        headers: jsonHeaders(),
        body: JSON.stringify({ url }),
      }),
    );
  },

  async deleteSource(kbId: string, srcId: string) {
    return handle<void>(
      await fetch(`${API_BASE}/api/kb/${kbId}/sources/${srcId}`, {
        method: "DELETE",
        headers: authHeaders(),
      }),
    );
  },

  // ---- wiki pages ----
  async listPages(kbId: string) {
    return handle<PageSummary[]>(
      await fetch(`${API_BASE}/api/kb/${kbId}/pages`, {
        headers: authHeaders(),
      }),
    );
  },

  async getPage(kbId: string, slug: string) {
    return handle<PageDetail>(
      await fetch(`${API_BASE}/api/kb/${kbId}/pages/${encodeURIComponent(slug)}`, {
        headers: authHeaders(),
      }),
    );
  },

  // ---- query ----
  async query(kbId: string, question: string, save_as_page = false) {
    return handle<QueryResponse>(
      await fetch(`${API_BASE}/api/kb/${kbId}/query`, {
        method: "POST",
        headers: jsonHeaders(),
        body: JSON.stringify({ question, save_as_page }),
      }),
    );
  },

  // ---- llm config (kb-level) ----
  async getLlmConfig(kbId: string) {
    return handle<LlmConfig>(
      await fetch(`${API_BASE}/api/kb/${kbId}/llm-config`, {
        headers: authHeaders(),
      }),
    );
  },

  async setLlmConfig(kbId: string, cfg: LlmConfigInput) {
    return handle<LlmConfig>(
      await fetch(`${API_BASE}/api/kb/${kbId}/llm-config`, {
        method: "PUT",
        headers: jsonHeaders(),
        body: JSON.stringify({ provider: "openai", ...cfg }),
      }),
    );
  },

  // ---- members ----
  async listMembers(kbId: string) {
    return handle<Member[]>(
      await fetch(`${API_BASE}/api/kb/${kbId}/members`, {
        headers: authHeaders(),
      }),
    );
  },

  async addMember(kbId: string, email: string, role: Role) {
    return handle<Member>(
      await fetch(`${API_BASE}/api/kb/${kbId}/members`, {
        method: "POST",
        headers: jsonHeaders(),
        body: JSON.stringify({ email, role }),
      }),
    );
  },

  async updateMember(kbId: string, userId: string, role: Role) {
    return handle<Member>(
      await fetch(`${API_BASE}/api/kb/${kbId}/members/${userId}`, {
        method: "PATCH",
        headers: jsonHeaders(),
        body: JSON.stringify({ role }),
      }),
    );
  },

  async removeMember(kbId: string, userId: string) {
    return handle<void>(
      await fetch(`${API_BASE}/api/kb/${kbId}/members/${userId}`, {
        method: "DELETE",
        headers: authHeaders(),
      }),
    );
  },
};
