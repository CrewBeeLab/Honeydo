import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface WorkbenchLayoutProps {
  header?: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function WorkbenchLayout({ header, toolbar, children, className }: WorkbenchLayoutProps) {
  return (
    <div className={cn("mx-auto flex h-full w-full max-w-7xl flex-col gap-6 p-8", className)}>
      {header}
      {toolbar}
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}
