import type { Key, ReactNode } from "react"
import { Bot, User } from "lucide-react"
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
    <div className={cn("flex w-full gap-3", isUser ? "justify-end" : "justify-start", className)}>
      {!isUser && <Avatar tone="agent" />}
      <div className={cn("flex max-w-[760px] flex-col gap-1", isUser ? "items-end" : "items-start")}>
        <div className="px-1 text-[11px] font-medium text-[var(--text-tertiary)]">{isUser ? "You" : "Honeydo Agent"}</div>
        <div
          className={cn(
            "whitespace-pre-wrap text-[15px] leading-relaxed",
            isUser
              ? "max-w-[min(680px,88%)] rounded-[var(--honeydo-radius-xl)] rounded-tr-sm border border-[var(--border-subtle)] bg-[var(--message-user-bg)] px-4 py-3 text-[var(--text-primary)] shadow-[var(--shadow-soft)]"
              : "max-w-[720px] rounded-[var(--honeydo-radius-xl)] rounded-tl-sm border border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-3 text-[var(--honeydo-text-secondary)] shadow-sm"
          )}
        >
          {children}
        </div>
        {timestamp && <span className="px-2 text-[11px] text-[var(--honeydo-text-muted)]">{timestamp}</span>}
      </div>
      {isUser && <Avatar tone="user" />}
    </div>
  )
}

function Avatar({ tone }: { tone: "agent" | "user" }) {
  const Icon = tone === "agent" ? Bot : User
  return (
    <div className={cn("mt-5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border", tone === "agent" ? "border-[var(--honeydo-border-subtle)] bg-[var(--surface-1)] text-[var(--honeydo-honey-text)]" : "border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)]")}>
      <Icon size={15} />
    </div>
  )
}
