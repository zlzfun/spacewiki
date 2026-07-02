export type Role = "owner" | "editor" | "reader";

export type PageType =
  | "index"
  | "overview"
  | "concept"
  | "entity"
  | "source"
  | "log";

export type Kb = {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  is_public: boolean;
  storage_used: number;
  schema_config: string | null;
  my_role: Role | null;
};

export type PageSummary = {
  id: string;
  slug: string;
  title: string;
  type: PageType;
  updated_at: string;
};

export type PageLinkRef = { slug: string; title: string };

export type PageDetail = {
  id: string;
  slug: string;
  title: string;
  type: PageType;
  content: string;
  updated_at: string;
  links: PageLinkRef[];
  backlinks: PageLinkRef[];
  source_ids: string[];
};

export type SourceStatus =
  | "pending"
  | "extracted"
  | "ingested"
  | "failed";

export type Source = {
  id: string;
  kind: "url" | "file";
  original_name: string;
  url: string | null;
  mime: string | null;
  sha256: string;
  status: SourceStatus;
  error: string | null;
  created_at: string;
};

export type IngestAccepted = {
  source_id: string;
  job_id: string | null;
  deduplicated: boolean;
};

export type QueryResponse = {
  answer: string;
  source_slugs: string[];
};

export type Member = {
  user_id: string;
  email: string;
  display_name: string;
  role: Role;
};

export type LlmConfig = {
  id: string;
  name: string;
  provider: string;
  base_url: string | null;
  chat_model: string;
  embedding_model: string;
  has_api_key: boolean;
} | null;

export type LlmConfigInput = {
  provider?: string;
  base_url?: string | null;
  chat_model: string;
  embedding_model: string;
  api_key: string;
};

// ---- lint(维护体检) ----
export type LintPageRef = { slug: string; title: string; type: PageType };

export type BrokenLink = {
  from_slug: string;
  from_title: string;
  target: string;
};

export type StalePage = {
  slug: string;
  title: string;
  type: PageType;
  updated_at: string;
  days: number;
};

export type LintReport = {
  page_count: number;
  broken_links: BrokenLink[];
  orphans: LintPageRef[];
  stale: StalePage[];
  thin: LintPageRef[];
};

// 侧栏分组顺序与显示名
export const PAGE_GROUPS: { key: PageType[]; label: string }[] = [
  { key: ["index", "overview"], label: "总览" },
  { key: ["concept"], label: "概念" },
  { key: ["entity"], label: "实体" },
  { key: ["source"], label: "来源" },
  { key: ["log"], label: "日志" },
];
