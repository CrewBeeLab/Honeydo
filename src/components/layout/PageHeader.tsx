import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, description, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <header className={cn("flex min-h-16 items-center justify-between gap-6", className)}>
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">{eyebrow}</div>}
        <h1 className="truncate text-2xl font-semibold tracking-tight text-[var(--text-primary)]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--text-muted)]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
