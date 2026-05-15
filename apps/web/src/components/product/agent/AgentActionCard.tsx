import { ArrowRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { AgentPlannedAction } from "@/features/agent/types"

interface AgentActionCardProps {
  title: string;
  riskLabel: string;
  actions: AgentPlannedAction[];
  status?: string;
  isConfirming?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}

export function AgentActionCard({ title, riskLabel, actions, status = "pending_confirmation", isConfirming = false, onConfirm, onCancel }: AgentActionCardProps) {
  const canConfirm = status === "pending_confirmation"

  return (
    <div className="pb-agent-card p-5 w-full max-w-[var(--content-max-sm)] flex flex-col">
      <div className="pb-agent-kicker mb-4">
        <div className="pb-agent-core-icon" />
        <span>PlanBee Agent</span>
      </div>

      <div className="flex items-start justify-between mb-4">
        <h3 className="pb-title text-base">{title}</h3>
        <span className="text-[11px] text-[var(--text-tertiary)] bg-[var(--surface-2)] border border-[var(--border-hairline)] px-2 py-1 rounded">风险：{riskLabel}</span>
      </div>

      <div className="space-y-3 mb-6 relative before:absolute before:inset-0 before:left-[11px] before:h-full before:w-px before:border-l before:border-dashed before:border-[var(--pb-border-strong)]">
        {actions.map((action) => (
          <div key={action.id} className="relative flex flex-col justify-normal pl-8">
            <div className="absolute left-[-1px] flex items-center justify-center w-6 h-6 rounded-full border border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--text-muted)] z-10">
              <ArrowRight size={10} className="text-[var(--pb-text-secondary)]" />
            </div>
            <div className="w-full p-3 rounded-[var(--radius-md)] bg-[var(--surface-hover)] border border-[var(--border-subtle)] flex items-center gap-3">
              <Badge variant="success">{action.type}</Badge>
              <p className="text-[13px] text-[var(--pb-text-secondary)]">{action.previewText}</p>
              {action.status && <span className="ml-auto text-xs text-[var(--text-muted)]">{action.status}</span>}
            </div>
            {action.error && <div className="mt-1 text-xs text-[var(--danger)]">{action.error}</div>}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-[var(--pb-border-subtle)]">
        <Button className="pb-button pb-button-primary" disabled={!canConfirm || isConfirming} onClick={onConfirm}>确认执行这 {actions.length} 项更改</Button>
        <Button className="pb-button pb-button-ghost" disabled={!canConfirm || isConfirming} onClick={onCancel}>取消</Button>
        {!canConfirm && <span className="text-xs text-[var(--text-muted)]">状态：{status}</span>}
      </div>
    </div>
  )
}
