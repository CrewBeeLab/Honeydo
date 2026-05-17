import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface ChatLayoutProps {
  header?: ReactNode;
  children: ReactNode;
  composer?: ReactNode;
  statusBar?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function ChatLayout({ header, children, composer, statusBar, compact = false, className }: ChatLayoutProps) {
  return (
    <div className={cn("flex h-full flex-col overflow-hidden bg-[var(--bg-workbench)] text-[var(--text-primary)]", className)}>
      {header && !compact && <div className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-workbench)]/95 px-10 py-4 backdrop-blur">{header}</div>}
      <div className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto scroll-smooth", compact ? "gap-4 p-4" : "mx-auto w-full max-w-[var(--content-max-md)] gap-5 px-6 py-8")}>{children}</div>
      {(composer || statusBar) && (
        <div className={cn("shrink-0 border-t border-[var(--border-hairline)] bg-[var(--panel-bottom)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--panel-bottom)]/80", compact ? "p-4" : "px-6 py-4")}>
          <div className="mx-auto w-full max-w-[760px] space-y-2">
            {statusBar}
            {composer}
          </div>
        </div>
      )}
    </div>
  )
}
