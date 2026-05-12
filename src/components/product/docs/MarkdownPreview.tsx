import type { ReactNode } from "react"

export function MarkdownPreview({ children }: { children: ReactNode }) {
  return (
    <div className="markdown-prose markdown-preview space-y-5 rounded-[var(--radius-page)] border border-[var(--border-default)] px-14 py-12 shadow-[var(--shadow-panel)] [background:var(--document-reader-surface)]">
      {children}
    </div>
  )
}
