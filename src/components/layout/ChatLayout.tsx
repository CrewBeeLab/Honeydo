import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface ChatLayoutProps {
  header?: ReactNode;
  children: ReactNode;
  composer?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function ChatLayout({ header, children, composer, compact = false, className }: ChatLayoutProps) {
  return (
    <div className={cn("flex h-full flex-col overflow-hidden bg-[var(--bg-workbench)] text-[var(--text-primary)]", className)}>
      {header && !compact && <div className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-workbench)] px-10 py-5">{header}</div>}
      <div className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto", compact ? "gap-4 p-4" : "mx-auto w-full max-w-[var(--content-max-md)] gap-6 px-6 py-8")}>{children}</div>
      {composer && <div className={cn("shrink-0 border-t border-[var(--border-hairline)] bg-[var(--panel-bottom)]", compact ? "p-4" : "px-10 py-5")}>{composer}</div>}
    </div>
  )
}
