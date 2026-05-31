import { ArrowRight, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { AgentPlannedAction } from "@/features/agent/types"

interface AgentActionCardProps {
  title: string;
  riskLabel: string;
  actions: AgentPlannedAction[];
  status?: string;
  isConfirming?: boolean;
  isCancelling?: boolean;
  requiresSecondConfirmation?: boolean;
  secondConfirmationArmed?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}

export function AgentActionCard({ title, riskLabel, actions, status = "pending_confirmation", isConfirming = false, isCancelling = false, requiresSecondConfirmation = false, secondConfirmationArmed = false, onConfirm, onCancel }: AgentActionCardProps) {
  const canConfirm = status === "pending_confirmation"
  const isBusy = isConfirming || isCancelling

  return (
    <div className="honeydo-agent-card p-5 w-full max-w-[var(--content-max-sm)] flex flex-col">
      <div className="honeydo-agent-kicker mb-4">
        <div className="honeydo-agent-core-icon" />
        <span>Honeydo Agent</span>
      </div>

      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="honeydo-title text-base">{title}</h3>
          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]"><ShieldCheck size={12} /> Review the plan. Nothing is written until you confirm.</div>
        </div>
        <span className="text-[11px] text-[var(--text-tertiary)] bg-[var(--surface-2)] border border-[var(--border-hairline)] px-2 py-1 rounded">风险：{riskLabel}</span>
      </div>

      <div className="space-y-3 mb-6 relative before:absolute before:inset-0 before:left-[11px] before:h-full before:w-px before:border-l before:border-dashed before:border-[var(--honeydo-border-strong)]">
        {actions.map((action) => (
          <div key={action.id} className="relative flex flex-col justify-normal pl-8">
            <div className="absolute left-[-1px] flex items-center justify-center w-6 h-6 rounded-full border border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--text-muted)] z-10">
              <ArrowRight size={10} className="text-[var(--honeydo-text-secondary)]" />
            </div>
            <div className="w-full p-3 rounded-[var(--radius-md)] bg-[var(--surface-hover)] border border-[var(--border-subtle)] flex items-center gap-3">
              <Badge variant="success">{action.type}</Badge>
              <p className="text-[13px] text-[var(--honeydo-text-secondary)]">{action.previewText}</p>
              {action.status && <span className="ml-auto text-xs text-[var(--text-muted)]">{action.status}</span>}
            </div>
            {action.error && <div className="mt-1 text-xs text-[var(--danger)]">{action.error}</div>}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-[var(--honeydo-border-subtle)]">
        <Button className="honeydo-button honeydo-button-primary" disabled={!canConfirm || isBusy || actions.length === 0} onClick={onConfirm}>{requiresSecondConfirmation && !secondConfirmationArmed ? "进入二次确认" : `确认执行这 ${actions.length} 项更改`}</Button>
        <Button className="honeydo-button honeydo-button-ghost" disabled={!canConfirm || isBusy || !onCancel} onClick={onCancel}>取消计划</Button>
        {!canConfirm && <span className="text-xs text-[var(--text-muted)]">状态：{status}</span>}
        {actions.length === 0 && canConfirm && <span className="text-xs text-[var(--text-muted)]">当前没有待执行写操作。</span>}
      </div>
      {requiresSecondConfirmation && canConfirm && (
        <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--surface-1)] p-3 text-xs leading-5 text-[var(--text-secondary)]">
          {secondConfirmationArmed ? "二次确认已开启：请再次确认执行。删除、归档、合并或覆盖类操作会影响现有 Todo。" : "该计划包含删除、归档、合并或覆盖类高风险操作，需要二次确认。第一次点击只会打开二次确认，不会写入数据。"}
        </div>
      )}
    </div>
  )
}
