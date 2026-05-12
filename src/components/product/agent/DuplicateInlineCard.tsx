import { Badge } from "@/components/ui/badge"

interface DuplicateInlineCardProps {
  similarity: number;
  candidateTitle: string;
  existingTitle: string;
  reason: string;
}

export function DuplicateInlineCard({ similarity, candidateTitle, existingTitle, reason }: DuplicateInlineCardProps) {
  return (
    <div className="pb-duplicate-card mb-5">
      <div className="pb-duplicate-header mb-3">
        <span className="text-xs text-[var(--pb-text-muted)]">Duplicate Check</span>
        <span className="pb-duplicate-score">Similarity {similarity}%</span>
      </div>
      <div className="pb-duplicate-row">
        <div className="pb-duplicate-label">Candidate</div>
        <div className="pb-duplicate-value">{candidateTitle}</div>
      </div>
      <div className="pb-duplicate-row">
        <div className="pb-duplicate-label">Existing</div>
        <div className="pb-duplicate-value">{existingTitle}</div>
      </div>
      <div className="mt-2 text-xs text-[var(--pb-text-secondary)] pt-3 border-t border-[var(--pb-border-hairline)]">{reason}</div>
    </div>
  )
}
