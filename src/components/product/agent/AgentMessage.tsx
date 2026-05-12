import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

interface AgentMessageProps {
  role: "user" | "agent" | "system";
  children: ReactNode;
  timestamp?: string;
  className?: string;
}

export function AgentMessage({ role, children, timestamp, className }: AgentMessageProps) {
  const isUser = role === "user"

  return (
    <div className={cn("flex flex-col gap-1", isUser ? "items-end" : "items-start", className)}>
      <div
        className={cn(
          isUser
            ? "bg-[rgba(16,24,32,0.96)] border border-[var(--pb-border-subtle)] p-4 rounded-[var(--pb-radius-xl)] rounded-tr-sm text-[15px] max-w-[88%] text-[var(--pb-text-primary)] shadow-[var(--pb-shadow-subtle)]"
            : "pb-agent-card p-5 rounded-tl-sm text-[15px] max-w-[720px] text-[var(--pb-text-secondary)] shadow-sm"
        )}
      >
        {children}
      </div>
      {timestamp && <span className="text-[11px] text-[var(--pb-text-muted)] px-2">{timestamp}</span>}
    </div>
  )
}
