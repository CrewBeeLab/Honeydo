import { Button } from "@/components/ui/button"
import { DuplicateInlineCard } from "./DuplicateInlineCard"

export function AgentUnderstandingCard() {
  return (
    <div className="agent-card p-5 w-full max-w-[var(--content-max-sm)] rounded-tl-sm flex flex-col">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-5 h-5 bg-[var(--accent-soft)] border border-[var(--accent-border)] rounded flex items-center justify-center text-[10px] font-bold text-[var(--accent)]">B</div>
        <span className="agent-card-header">PlanBee Agent</span>
      </div>
      <p className="mb-4 text-[15px] leading-relaxed">我理解你想新增 1 条待办，但发现了一条可能重复的事项：</p>
      <DuplicateInlineCard
        similarity={92}
        candidateTitle="整理客户会议纪要并发给张总"
        existingTitle="整理上周客户会议纪要"
        reason="原因：标题、对象、交付物高度相似。"
      />
      <div className="flex flex-col gap-2">
        <div className="text-[11px] text-[var(--text-tertiary)] uppercase tracking-wider font-medium mb-1">建议操作</div>
        <div className="flex flex-wrap gap-2">
          <Button variant="quiet" className="flex-1 min-w-[120px] text-[13px] px-3 py-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]" />
            合并到已有事项
          </Button>
          <Button variant="secondary" className="flex-1 min-w-[120px] text-[13px] px-3 py-2">保留已有，不新增</Button>
          <Button variant="secondary" className="flex-1 min-w-[120px] text-[13px] px-3 py-2">仍然新建</Button>
        </div>
      </div>
    </div>
  )
}
