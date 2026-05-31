import { Button } from "@/components/ui/button"
import { DuplicateInlineCard } from "./DuplicateInlineCard"

interface AgentUnderstandingCardProps {
  text?: string;
  summary?: string;
  showDuplicateExample?: boolean;
  nextAction?: string;
  isPending?: boolean;
  onContinue?: () => void;
  onCancel?: () => void;
}

export function AgentUnderstandingCard({ text, summary, showDuplicateExample = false, nextAction, isPending = false, onContinue, onCancel }: AgentUnderstandingCardProps) {
  return (
    <div className="honeydo-agent-card p-5 w-full max-w-[var(--content-max-sm)] flex flex-col">
      <div className="honeydo-agent-kicker mb-4">
        <div className="honeydo-agent-core-icon" />
        <span>Honeydo Agent</span>
      </div>
      <p className="mb-4 text-[15px] leading-relaxed">{text ?? "我会先生成候选 Todo 与执行计划，等待你确认后再写入数据库。"}</p>
      {summary && <p className="mb-4 text-[13px] text-[var(--honeydo-text-secondary)]">{summary}</p>}
      {nextAction && <p className="mb-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3 text-[13px] text-[var(--honeydo-text-secondary)]">下一步：{nextAction}</p>}
      {showDuplicateExample && (
        <DuplicateInlineCard
          similarity={92}
          candidateTitle="整理客户会议纪要并发给张总"
          existingTitle="整理上周客户会议纪要"
          reason="原因：标题、对象、交付物高度相似。"
        />
      )}
      {showDuplicateExample && <div className="flex flex-col gap-2">
        <div className="text-[11px] text-[var(--honeydo-text-subtle)] uppercase tracking-wider font-medium mb-1">建议操作</div>
        <div className="flex flex-wrap gap-2">
          <Button className="honeydo-button honeydo-button-primary flex-1 min-w-[120px] text-[13px] px-3 py-2">
            合并到已有事项
          </Button>
          <Button className="honeydo-button honeydo-button-secondary flex-1 min-w-[120px] text-[13px] px-3 py-2">保留已有，不新增</Button>
          <Button className="honeydo-button honeydo-button-honey-subtle flex-1 min-w-[120px] text-[13px] px-3 py-2">仍然新建</Button>
        </div>
      </div>}
      {(onContinue || onCancel) && (
        <div className="mt-2 flex flex-wrap gap-2 border-t border-[var(--honeydo-border-subtle)] pt-4">
          <Button variant="secondary" disabled={isPending} onClick={onContinue}>{isPending ? "分析中" : "继续分析"}</Button>
          <Button variant="ghost" disabled={isPending} onClick={onCancel}>取消</Button>
        </div>
      )}
    </div>
  )
}
