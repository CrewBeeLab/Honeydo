import { Button } from "@/components/ui/button"
import { DuplicateInlineCard } from "./DuplicateInlineCard"

export function AgentUnderstandingCard() {
  return (
    <div className="pb-agent-card p-5 w-full max-w-[var(--content-max-sm)] flex flex-col">
      <div className="pb-agent-kicker mb-4">
        <div className="pb-agent-core-icon" />
        <span>PlanBee Agent</span>
      </div>
      <p className="mb-4 text-[15px] leading-relaxed">我理解你想新增 1 条待办，但发现了一条可能重复的事项：</p>
      <DuplicateInlineCard
        similarity={92}
        candidateTitle="整理客户会议纪要并发给张总"
        existingTitle="整理上周客户会议纪要"
        reason="原因：标题、对象、交付物高度相似。"
      />
      <div className="flex flex-col gap-2">
        <div className="text-[11px] text-[var(--pb-text-subtle)] uppercase tracking-wider font-medium mb-1">建议操作</div>
        <div className="flex flex-wrap gap-2">
          <Button className="pb-button pb-button-primary flex-1 min-w-[120px] text-[13px] px-3 py-2">
            合并到已有事项
          </Button>
          <Button className="pb-button pb-button-secondary flex-1 min-w-[120px] text-[13px] px-3 py-2">保留已有，不新增</Button>
          <Button className="pb-button pb-button-honey-subtle flex-1 min-w-[120px] text-[13px] px-3 py-2">仍然新建</Button>
        </div>
      </div>
    </div>
  )
}
