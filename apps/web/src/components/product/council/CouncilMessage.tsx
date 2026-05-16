import { AgentMessage } from "@/components/product/agent/AgentMessage"
import type { CouncilMessage as CouncilMessageData, CouncilSkill } from "@/features/council/types"

interface CouncilMessageProps {
  message: CouncilMessageData;
  skill?: CouncilSkill;
}

export function CouncilMessage({ message, skill }: CouncilMessageProps) {
  if (message.role === "user") {
    return <AgentMessage role="user">{message.content}</AgentMessage>
  }

  if (message.role === "system") {
    return <AgentMessage role="system">{message.content}</AgentMessage>
  }

  if (!message.answer && !message.reason && !message.nextStep) {
    return <AgentMessage role="agent" timestamp={skill ? skill.name : undefined}>{message.content}</AgentMessage>
  }

  return (
    <AgentMessage role="agent" timestamp={skill ? skill.name : undefined}>
      <div className="space-y-5 leading-[1.75]">
        <p className="text-[var(--text-primary)]">我的判断：<strong className="text-lg font-semibold">{message.answer}</strong></p>
        {message.reason && (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[var(--accent-strong)]">
              <span className="h-3 w-1 rounded-full bg-[var(--accent)]" />
              为什么：
            </p>
            <ol className="ml-4 list-decimal space-y-3.5 text-[14.5px] leading-[1.8] text-[var(--text-secondary)]">
              {message.reason.map((item) => <li key={item}>{item}</li>)}
            </ol>
          </div>
        )}
        {message.nextStep && (
          <div className="mt-2 space-y-2 rounded-[var(--radius-card)] border border-[var(--border-hairline)] bg-[var(--surface-2)] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">建议下一步</p>
            <p className="text-sm font-medium text-[var(--text-primary)]">{message.nextStep}</p>
          </div>
        )}
      </div>
    </AgentMessage>
  )
}
