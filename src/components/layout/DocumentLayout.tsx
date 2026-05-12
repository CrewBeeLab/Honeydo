import type { ReactNode } from "react"

interface DocumentLayoutProps {
  sidebar: ReactNode;
  toolbar: ReactNode;
  children: ReactNode;
}

export function DocumentLayout({ sidebar, toolbar, children }: DocumentLayoutProps) {
  return (
    <div className="pb-docs-layout">
      <aside className="pb-doc-list flex h-full w-full shrink-0 flex-col overflow-y-auto">
        {sidebar}
      </aside>
      <section className="flex h-full min-w-0 flex-1 flex-col bg-transparent">
        <div className="h-[73px] shrink-0 border-b border-[var(--pb-border-hairline)] bg-[rgba(5,8,11,0.5)] px-10">{toolbar}</div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </section>
    </div>
  )
}
