import type { Key, ReactNode } from "react"
import { cn } from "@/lib/utils"

interface AgentMessageProps {
  key?: Key;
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
            ? "bg-[var(--message-user-bg)] border border-[var(--border-subtle)] p-4 rounded-[var(--pb-radius-xl)] rounded-tr-sm text-[15px] max-w-[88%] text-[var(--text-primary)] shadow-[var(--shadow-soft)]"
            : "pb-agent-card p-5 rounded-tl-sm text-[15px] max-w-[720px] text-[var(--pb-text-secondary)] shadow-sm"
        )}
      >
        {children}
      </div>
      {timestamp && <span className="text-[11px] text-[var(--pb-text-muted)] px-2">{timestamp}</span>}
    </div>
  )
}
