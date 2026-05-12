import { ArrowRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { AgentPlannedAction } from "@/features/agent/types"

interface AgentActionCardProps {
  title: string;
  riskLabel: string;
  actions: AgentPlannedAction[];
}

export function AgentActionCard({ title, riskLabel, actions }: AgentActionCardProps) {
  return (
    <div className="agent-card is-reviewing p-5 w-full max-w-[var(--content-max-sm)] rounded-tl-sm flex flex-col">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-5 h-5 bg-[var(--accent-soft)] border border-[var(--accent-border)] rounded flex items-center justify-center text-[10px] font-bold text-[var(--accent)]">B</div>
        <span className="agent-card-header text-[var(--accent)]">PlanBee Agent</span>
      </div>

      <div className="flex items-start justify-between mb-4">
        <h3 className="agent-card-title text-base">{title}</h3>
        <span className="text-[11px] text-[var(--text-tertiary)] bg-[var(--surface-2)] border border-[var(--border-hairline)] px-2 py-1 rounded">风险：{riskLabel}</span>
      </div>

      <div className="space-y-3 mb-6 relative before:absolute before:inset-0 before:left-[11px] before:h-full before:w-px before:border-l before:border-dashed before:border-[var(--border-strong)]">
        {actions.map((action) => (
          <div key={action.id} className="relative flex items-center justify-normal pl-8">
            <div className="absolute left-[-1px] flex items-center justify-center w-6 h-6 rounded-full border border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--text-muted)] z-10">
              <ArrowRight size={10} className="text-[var(--text-secondary)]" />
            </div>
            <div className="w-full p-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] border border-[var(--border-default)] flex items-center gap-3">
              <Badge variant="success">{action.type}</Badge>
              <p className="text-[13px] text-[var(--text-secondary)]">{action.previewText}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
        <Button variant="quiet" className="text-sm h-9 px-5 py-2">执行这 {actions.length} 项更改</Button>
        <Button variant="ghost" className="text-sm h-9 px-4">取消</Button>
      </div>
    </div>
  )
}
