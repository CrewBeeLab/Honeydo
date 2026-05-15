import { Badge } from "@/components/ui/badge"
import type { DuplicateMatch, ExtractionCandidate } from "@/features/agent/types"

interface TodoCandidateCardProps {
  candidates: ExtractionCandidate[];
  duplicates: DuplicateMatch[];
}

export function TodoCandidateCard({ candidates, duplicates }: TodoCandidateCardProps) {
  if (candidates.length === 0) return null

  return (
    <div className="pb-agent-card w-full max-w-[var(--content-max-sm)] p-5">
      <div className="pb-agent-kicker mb-4">
        <div className="pb-agent-core-icon" />
        <span>Candidate Todos</span>
      </div>
      <div className="space-y-3">
        {candidates.map((candidate) => {
          const candidateDuplicates = duplicates.filter((duplicate) => duplicate.candidateId === candidate.id || duplicate.candidateTitle === candidate.title)
          return (
            <div key={candidate.id} className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-hover)] p-3">
              <div className="mb-2 flex items-center gap-2">
                <Badge variant={candidate.status === "duplicate" ? "signal" : "success"}>{candidate.status}</Badge>
                {candidate.priorityGuess && <span className="text-xs text-[var(--text-muted)]">{candidate.priorityGuess.code}</span>}
                {candidate.typeGuess && <span className="text-xs text-[var(--text-muted)]">{candidate.typeGuess.name}</span>}
                {typeof candidate.confidence === "number" && <span className="ml-auto text-xs text-[var(--text-muted)]">{Math.round(candidate.confidence * 100)}%</span>}
              </div>
              <div className="text-sm font-medium text-[var(--text-primary)]">{candidate.title}</div>
              {candidate.description && <div className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">{candidate.description}</div>}
              {candidateDuplicates.length > 0 && (
                <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface-1)] p-2 text-xs text-[var(--text-secondary)]">
                  发现疑似重复：{candidateDuplicates.map((duplicate) => duplicate.existingTitle).join("、")}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
