"use client";

import type { ReactNode } from "react";

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-[var(--color-muted)]">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--color-line-strong)] border-t-[var(--color-accent)]" />
      {label}
    </span>
  );
}

export function Empty({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-24 text-center">
      <p className="text-[var(--color-ink)]">{title}</p>
      {hint && <p className="max-w-sm text-sm text-[var(--color-muted)]">{hint}</p>}
      {children}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-[var(--color-danger)]">{children}</p>;
}

/** 极简主按钮 */
export function Button({
  children,
  variant = "solid",
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "ghost" | "outline";
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition disabled:opacity-40 disabled:cursor-not-allowed";
  const styles = {
    solid:
      "bg-[var(--color-ink)] text-white hover:bg-black",
    outline:
      "border border-[var(--color-line-strong)] text-[var(--color-ink)] hover:bg-[var(--color-bg)]",
    ghost:
      "text-[var(--color-muted)] hover:bg-[var(--color-bg)] hover:text-[var(--color-ink)]",
  }[variant];
  return (
    <button className={`${base} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3 py-1.5 text-sm outline-none placeholder:text-[var(--color-faint)] focus:border-[var(--color-accent)] ${props.className ?? ""}`}
    />
  );
}
