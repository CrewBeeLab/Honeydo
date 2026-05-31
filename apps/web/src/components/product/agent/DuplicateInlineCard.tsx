import { Button } from "@/components/ui/button"

interface DuplicateInlineCardProps {
  similarity: number;
  candidateTitle: string;
  existingTitle: string;
  reason: string;
  decision?: "skip" | "create_new";
  isUpdating?: boolean;
  onConfirmDuplicate?: () => void;
  onCreateNew?: () => void;
  onEditCandidate?: () => void;
}

export function DuplicateInlineCard({ similarity, candidateTitle, existingTitle, reason, decision, isUpdating = false, onConfirmDuplicate, onCreateNew, onEditCandidate }: DuplicateInlineCardProps) {
  return (
    <div className="honeydo-duplicate-card mb-5">
      <div className="honeydo-duplicate-header mb-3">
        <span className="text-xs text-[var(--honeydo-text-muted)]">Duplicate Check</span>
        <span className="honeydo-duplicate-score">Similarity {similarity}%</span>
      </div>
      <div className="honeydo-duplicate-row">
        <div className="honeydo-duplicate-label">Candidate</div>
        <div className="honeydo-duplicate-value">{candidateTitle}</div>
      </div>
      <div className="honeydo-duplicate-row">
        <div className="honeydo-duplicate-label">Existing</div>
        <div className="honeydo-duplicate-value">{existingTitle}</div>
      </div>
      <div className="mt-2 text-xs text-[var(--honeydo-text-secondary)] pt-3 border-t border-[var(--honeydo-border-hairline)]">{reason}</div>
      {decision && (
        <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-2 text-xs text-[var(--text-secondary)]">
          Decision: {decision === "create_new" ? "仍然创建新待办，等待最终确认。" : "确认重复，不新增。"}
        </div>
      )}
      {(onConfirmDuplicate || onCreateNew || onEditCandidate) && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--honeydo-border-hairline)] pt-3">
          <Button variant="secondary" size="sm" disabled={isUpdating} onClick={onConfirmDuplicate}>确认重复，不新增</Button>
          <Button variant="quiet" size="sm" disabled={isUpdating} onClick={onCreateNew}>仍然创建新待办</Button>
          <Button variant="ghost" size="sm" disabled={isUpdating} onClick={onEditCandidate}>编辑候选项</Button>
          <Button variant="ghost" size="sm" disabled title="Merge is not implemented in this MVP slice">合并到已有事项</Button>
        </div>
      )}
    </div>
  )
}
