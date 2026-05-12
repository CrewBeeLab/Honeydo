import type { ReactNode } from "react"

interface DocumentLayoutProps {
  sidebar: ReactNode;
  toolbar: ReactNode;
  children: ReactNode;
}

export function DocumentLayout({ sidebar, toolbar, children }: DocumentLayoutProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden [background:var(--workbench-bg-gradient)] text-[var(--text-primary)] md:flex-row">
      <aside className="flex h-full w-full shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--document-list-bg)] md:w-80">
        {sidebar}
      </aside>
      <section className="flex h-full min-w-0 flex-1 flex-col [background:var(--workbench-bg-gradient)]">
        <div className="h-[73px] shrink-0 border-b border-[var(--border-hairline)] [background:var(--panel-topbar)] px-10 backdrop-blur-xl">{toolbar}</div>
        <div className="min-h-0 flex-1 overflow-y-auto px-10 py-10">{children}</div>
      </section>
    </div>
  )
}
