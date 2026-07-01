"use client";

import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { useKb } from "@/lib/kb-context";

const WIKI = "wiki:";
const MISS = "wikimiss:";

/** 把 [[目标]] / [[目标|显示]] 预处理为带自定义 scheme 的 markdown 链接 */
function preprocess(
  content: string,
  resolve: (target: string) => string | null,
): string {
  return content.replace(/\[\[([^\]]+?)\]\]/g, (_m, inner: string) => {
    const [rawTarget, rawDisplay] = inner.split("|");
    const target = rawTarget.trim();
    const display = (rawDisplay ?? rawTarget).trim();
    const slug = resolve(target);
    // 转义 markdown 链接文本里的方括号
    const text = display.replace(/[[\]]/g, "\\$&");
    return slug
      ? `[${text}](${WIKI}${encodeURIComponent(slug)})`
      : `[${text}](${MISS})`;
  });
}

/** 仅放行安全的链接协议;wiki:/wikimiss: 内部使用,http/https/mailto/相对路径允许 */
function urlTransform(url: string): string {
  if (url.startsWith(WIKI) || url.startsWith(MISS)) return url;
  const safe = /^(https?:|mailto:|tel:|#|\/|\.)/i;
  return safe.test(url) ? url : "";
}

export function Markdown({ content }: { content: string }) {
  const { kbId, resolveWikilink } = useKb();
  const processed = preprocess(content, resolveWikilink);

  const components: Components = {
    a({ href, children, ...rest }) {
      const url = href ?? "";
      if (url.startsWith(WIKI)) {
        const slug = decodeURIComponent(url.slice(WIKI.length));
        return (
          <Link href={`/kb/${kbId}/page/${encodeURIComponent(slug)}`}>
            {children}
          </Link>
        );
      }
      if (url.startsWith(MISS)) {
        return (
          <span className="redlink" title="页面尚未生成">
            {children}
          </span>
        );
      }
      return (
        <a href={url} target="_blank" rel="noreferrer" {...rest}>
          {children}
        </a>
      );
    },
  };

  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={urlTransform}
        components={components}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}
