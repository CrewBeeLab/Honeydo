import type { ReactNode } from "react"

export function MarkdownPreview({ children }: { children: ReactNode }) {
  return (
    <div className="markdown-prose markdown-preview space-y-5 bg-[var(--document-reader-bg)] border border-[var(--border-subtle)] rounded-[var(--radius-page)] px-11 py-10 shadow-[var(--shadow-panel)]">
      {children}
    </div>
  )
}
