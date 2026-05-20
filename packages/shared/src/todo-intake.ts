import type { TodoPriority } from "./todo";

export type CandidateStatus = "pending" | "accepted" | "rejected" | "duplicate" | "created";

/** A proposed Todo before it becomes an authoritative TodoItem. */
export interface TodoCandidate {
  id: string;
  title: string;
  description?: string;
  priority?: TodoPriority;
  type?: string;
  dueAt?: string;
  sourceRawText: string;
  confidence: number;
  duplicateMatches?: DuplicateMatch[];
  status: CandidateStatus;
}

export interface DuplicateMatch {
  candidateId?: string;
  candidateTitle?: string;
  existingTodoId: string;
  existingTitle?: string;
  similarity: number;
  reason: string;
  matchedFields?: string[];
  suggestedAction: "skip" | "merge" | "create_new" | "ask_user";
}

export interface DedupeDecisionRecord {
  id: string;
  candidateId?: string;
  candidateTitle: string;
  existingTodoId?: string;
  existingTitle?: string;
  similarity?: number;
  reason?: string;
  matchedFields?: string[];
  decision: "skip" | "create_new" | "edit";
  actionPlanId?: string;
  decidedAt: string;
}
