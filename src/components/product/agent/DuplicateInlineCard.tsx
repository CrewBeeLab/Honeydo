import { Badge } from "@/components/ui/badge"

interface DuplicateInlineCardProps {
  similarity: number;
  candidateTitle: string;
  existingTitle: string;
  reason: string;
}

export function DuplicateInlineCard({ similarity, candidateTitle, existingTitle, reason }: DuplicateInlineCardProps) {
  return (
    <div className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-[var(--radius-card)] p-4 mb-5">
      <div className="flex items-center gap-2 mb-3">
        <Badge variant="signal">Similarity {similarity}%</Badge>
        <span className="text-xs text-[var(--text-muted)]">Duplicate Check</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <div className="text-[11px] text-[var(--text-tertiary)] uppercase tracking-wider mb-1 font-medium">Candidate</div>
          <div className="text-sm font-medium text-[var(--text-primary)]">{candidateTitle}</div>
        </div>
        <div>
          <div className="text-[11px] text-[var(--text-tertiary)] uppercase tracking-wider mb-1 font-medium">Existing</div>
          <div className="text-sm font-medium text-[var(--text-primary)]">{existingTitle}</div>
        </div>
      </div>
      <div className="mt-4 text-xs text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-3">{reason}</div>
    </div>
  )
}
