export type { AgentActionPlan, AgentPlannedAction as AgentAction, AgentPlannedAction, ExtractionCandidate, ExtractionCandidate as TodoCandidate } from "@/types"

export interface AgentChatMessage {
  id: string;
  role: "user" | "agent" | "system";
  content: string;
  createdAt: string;
}

export interface DuplicateMatch {
  candidateId?: string;
  candidateTitle: string;
  existingTodoId?: string;
  existingTitle: string;
  similarity: number;
  reason: string;
  suggestedAction?: "skip" | "merge" | "create_new" | "ask_user";
}
