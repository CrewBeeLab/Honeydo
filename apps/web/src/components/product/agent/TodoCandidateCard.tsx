import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { DuplicateMatch, ExtractionCandidate } from "@/features/agent/types"

export interface CandidateDraftPatch {
  title?: string;
  description?: string;
  priorityCode?: "P1" | "P2" | "P3" | "P4";
  typeName?: string;
  dueAt?: string;
}

interface TodoCandidateCardProps {
  candidates: ExtractionCandidate[];
  duplicates: DuplicateMatch[];
  isApplying?: boolean;
  onCandidateChange?: (candidateId: string, patch: CandidateDraftPatch) => void;
  onApplyCandidate?: (candidateId: string) => void;
  onSkipCandidate?: (candidateId: string) => void;
  onIncludeCandidate?: (candidateId: string) => void;
  candidateDecisions?: Record<string, "create" | "skip">;
}

export function TodoCandidateCard({ candidates, duplicates, isApplying = false, onCandidateChange, onApplyCandidate, onSkipCandidate, onIncludeCandidate, candidateDecisions = {} }: TodoCandidateCardProps) {
  if (candidates.length === 0) return null

  return (
    <div className="honeydo-agent-card w-full max-w-[var(--content-max-sm)] p-5">
      <div className="honeydo-agent-kicker mb-4">
        <div className="honeydo-agent-core-icon" />
        <span>Candidate Todos</span>
      </div>
      <div className="space-y-3">
        {candidates.map((candidate) => {
          const candidateDuplicates = duplicates.filter((duplicate) => duplicate.candidateId === candidate.id || duplicate.candidateTitle === candidate.title)
          const decision = candidateDecisions[candidate.id] ?? "create"
          return (
            <div key={candidate.id} className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-hover)] p-3">
              <div className="mb-2 flex items-center gap-2">
                <Badge variant={candidate.status === "duplicate" ? "signal" : "success"}>{candidate.status}</Badge>
                {candidate.priorityGuess && <span className="text-xs text-[var(--text-muted)]">{candidate.priorityGuess.code}</span>}
                {candidate.typeGuess && <span className="text-xs text-[var(--text-muted)]">{candidate.typeGuess.name}</span>}
                {typeof candidate.confidence === "number" && <span className="ml-auto text-xs text-[var(--text-muted)]">{Math.round(candidate.confidence * 100)}%</span>}
              </div>
              <div className="grid gap-3 md:grid-cols-[1fr_90px_140px_150px]">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Title</span>
                  <Input value={candidate.title} onChange={(event) => onCandidateChange?.(candidate.id, { title: event.target.value })} disabled={!onCandidateChange || isApplying} maxLength={200} />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Priority</span>
                  <select value={toPriorityValue(candidate.priorityGuess?.code)} onChange={(event) => onCandidateChange?.(candidate.id, { priorityCode: event.target.value as CandidateDraftPatch["priorityCode"] })} disabled={!onCandidateChange || isApplying} className="honeydo-filter-select h-9">
                    <option value="P1">P1</option>
                    <option value="P2">P2</option>
                    <option value="P3">P3</option>
                    <option value="P4">P4</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Type</span>
                  <Input value={candidate.typeGuess?.name ?? ""} onChange={(event) => onCandidateChange?.(candidate.id, { typeName: event.target.value })} disabled={!onCandidateChange || isApplying} />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Due date</span>
                  <Input type="date" value={candidate.dueAt?.slice(0, 10) ?? ""} onChange={(event) => onCandidateChange?.(candidate.id, { dueAt: event.target.value })} disabled={!onCandidateChange || isApplying} />
                </label>
              </div>
              <label className="mt-3 block space-y-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">Description</span>
                <textarea
                  value={candidate.description ?? ""}
                  onChange={(event) => onCandidateChange?.(candidate.id, { description: event.target.value })}
                  disabled={!onCandidateChange || isApplying}
                  className="min-h-[76px] w-full resize-y rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--input-bg)] p-3 text-sm leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-60"
                />
              </label>
              <details className="mt-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-2 text-xs text-[var(--text-muted)]">
                <summary className="cursor-pointer text-[var(--text-secondary)]">原文来源</summary>
                <div className="mt-2 whitespace-pre-wrap">{candidate.rawText}</div>
              </details>
              {candidateDuplicates.length > 0 && (
                <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface-1)] p-2 text-xs text-[var(--text-secondary)]">
                  发现疑似重复：{candidateDuplicates.map((duplicate) => duplicate.existingTitle).join("、")}
                </div>
              )}
              {onApplyCandidate && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-[var(--text-muted)]">Plan decision: {decision === "skip" ? "跳过，不写入" : "创建，待最终确认"}</div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" disabled={isApplying || decision === "skip"} onClick={() => onSkipCandidate?.(candidate.id)}>Skip</Button>
                    <Button variant="ghost" size="sm" disabled={isApplying || decision === "create"} onClick={() => onIncludeCandidate?.(candidate.id)}>Include</Button>
                  <Button variant="secondary" size="sm" disabled={isApplying || !candidate.title.trim()} onClick={() => onApplyCandidate(candidate.id)}>Apply edits to plan</Button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function toPriorityValue(value: string | undefined): "P1" | "P2" | "P3" | "P4" {
  if (value === "P1" || value === "P2" || value === "P3" || value === "P4") return value
  return "P3"
}
