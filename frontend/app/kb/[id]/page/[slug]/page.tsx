"use client";

import { use, useEffect, useState } from "react";
import { api } from "@/lib/api";

type LinkRef = { slug: string; title: string };
type Detail = {
  slug: string;
  title: string;
  type: string;
  content: string;
  links: LinkRef[];
  backlinks: LinkRef[];
  source_ids: string[];
};

export default function PageView({
  params,
}: {
  params: Promise<{ id: string; slug: string }>;
}) {
  const { id, slug } = use(params);
  const [page, setPage] = useState<Detail | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api
      .getPage(id, decodeURIComponent(slug))
      .then(setPage)
      .catch((e) => setErr(String(e)));
  }, [id, slug]);

  if (err) return <p style={{ color: "crimson" }}>{err}</p>;
  if (!page) return <p>加载中…</p>;

  return (
    <div>
      <p>
        <a href={`/kb/${id}`}>← 返回知识库</a>
      </p>
      <h3>
        {page.title} <small style={{ color: "#888" }}>[{page.type}]</small>
      </h3>
      <pre
        style={{
          whiteSpace: "pre-wrap",
          background: "#f6f6f6",
          padding: 12,
          borderRadius: 4,
        }}
      >
        {page.content}
      </pre>

      <h4>出链</h4>
      <ul>
        {page.links.map((l) => (
          <li key={l.slug}>
            <a href={`/kb/${id}/page/${encodeURIComponent(l.slug)}`}>{l.title}</a>
          </li>
        ))}
        {page.links.length === 0 && <li style={{ color: "#888" }}>无</li>}
      </ul>

      <h4>反向链接</h4>
      <ul>
        {page.backlinks.map((l) => (
          <li key={l.slug}>
            <a href={`/kb/${id}/page/${encodeURIComponent(l.slug)}`}>{l.title}</a>
          </li>
        ))}
        {page.backlinks.length === 0 && <li style={{ color: "#888" }}>无</li>}
      </ul>

      <p style={{ color: "#888" }}>溯源来源数:{page.source_ids.length}</p>
    </div>
  );
}
