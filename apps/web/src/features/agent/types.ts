import type { DuplicateMatch as SharedDuplicateMatch } from "@honeydo/shared"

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

export interface AgentUnderstandingPrompt {
  text: string;
  sourceRawText: string;
  nextAction?: string;
  databaseImpact: boolean;
}

export interface AgentTargetSelection {
  originalMessage: string;
  intentType: string;
  todos: import("@/types").WorkItem[];
}

export interface AgentExecutionReplay {
  plan: import("@/types").AgentActionPlan;
  skippedDuplicates: DuplicateMatch[];
}
