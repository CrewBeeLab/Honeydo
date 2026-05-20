import type { DuplicateMatch as SharedDuplicateMatch } from "@planbee/shared"

export type { AgentActionPlan, AgentPlannedAction as AgentAction, AgentPlannedAction, ExtractionCandidate, ExtractionCandidate as TodoCandidate } from "@/types"

export interface AgentChatMessage {
  id: string;
  role: "user" | "agent" | "system";
  content: string;
  createdAt: string;
}

export type DuplicateMatch = SharedDuplicateMatch & { candidateTitle: string; existingTitle: string };

export interface AgentDocPreview {
  title: string;
  markdown: string;
}

export interface AgentExecutionReplay {
  plan: import("@/types").AgentActionPlan;
  skippedDuplicates: DuplicateMatch[];
}
