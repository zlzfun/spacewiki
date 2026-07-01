import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "SpaceWiki",
  description: "平台化 LLM-Wiki(功能骨架)",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          maxWidth: 900,
          margin: "0 auto",
          padding: "1rem",
          lineHeight: 1.5,
        }}
      >
        <header style={{ borderBottom: "1px solid #ddd", marginBottom: "1rem" }}>
          <h2>
            <a href="/">SpaceWiki</a>{" "}
            <small style={{ color: "#888" }}>功能骨架 · 待二期设计</small>
          </h2>
        </header>
        {children}
      </body>
    </html>
  );
}
