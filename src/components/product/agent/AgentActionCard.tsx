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
    <div className="pb-agent-card p-5 w-full max-w-[var(--content-max-sm)] flex flex-col">
      <div className="pb-agent-kicker mb-4">
        <div className="pb-agent-core-icon" />
        <span>PlanBee Agent</span>
      </div>

      <div className="flex items-start justify-between mb-4">
        <h3 className="pb-title text-base">{title}</h3>
        <span className="text-[11px] text-[var(--pb-text-subtle)] bg-[rgba(255,255,255,0.035)] border border-[var(--pb-border-hairline)] px-2 py-1 rounded">风险：{riskLabel}</span>
      </div>

      <div className="space-y-3 mb-6 relative before:absolute before:inset-0 before:left-[11px] before:h-full before:w-px before:border-l before:border-dashed before:border-[var(--pb-border-strong)]">
        {actions.map((action) => (
          <div key={action.id} className="relative flex items-center justify-normal pl-8">
            <div className="absolute left-[-1px] flex items-center justify-center w-6 h-6 rounded-full border border-[var(--pb-border-strong)] bg-[rgba(13,19,26,0.92)] text-[var(--pb-text-muted)] z-10">
              <ArrowRight size={10} className="text-[var(--pb-text-secondary)]" />
            </div>
            <div className="w-full p-3 rounded-[var(--pb-radius-md)] bg-[rgba(255,255,255,0.02)] border border-[var(--pb-border-subtle)] flex items-center gap-3">
              <Badge variant="success">{action.type}</Badge>
              <p className="text-[13px] text-[var(--pb-text-secondary)]">{action.previewText}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-[var(--pb-border-subtle)]">
        <Button className="pb-button pb-button-primary">执行这 {actions.length} 项更改</Button>
        <Button className="pb-button pb-button-ghost">取消</Button>
      </div>
    </div>
  )
}
