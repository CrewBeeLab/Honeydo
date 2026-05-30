import type { TodoLink, TodoPriority, TodoStatus } from "./todo";

export type AgentActionType =
  | "create_todo"
  | "update_todo"
  | "complete_todo"
  | "archive_todo"
  | "delete_todo"
  | "merge_todos"
  | "link_doc"
  | "unlink_doc"
  | "create_doc"
  | "update_doc";

export interface CreateTodoPayload {
  id?: string;
  title: string;
  description?: string;
  status?: TodoStatus;
  priority?: TodoPriority;
  type?: string;
  dueAt?: string;
  links?: TodoLink[];
  sourceRawText?: string;
  sourceSessionId?: string;
  sourceDocId?: string;
  linkedDocIds?: string[];
}

export type AgentActionPayload = Record<string, unknown> & Partial<CreateTodoPayload>;

/** A proposed product mutation; execution is controlled by AgentActionPlan. */
export interface AgentAction {
  id?: string;
  type: AgentActionType;
  targetId?: string;
  previewText: string;
  payload: AgentActionPayload;
  status?: "pending" | "executed" | "failed";
  result?: Record<string, unknown>;
  error?: string;
  idempotencyKey?: string;
  executedAt?: string;
}

export type AgentActionPlanStatus = "pending_confirmation" | "confirmed" | "executing" | "executed" | "cancelled" | "expired" | "failed";
export type AgentRiskLevel = "low" | "medium" | "high";

export interface AgentActionPlan {
  id: string;
  workspaceId: string;
  sessionId?: string;
  agentRunId?: string;
  userMessageId?: string;
  userMessage: string;
  understanding: string;
  summary: string;
  riskLevel: AgentRiskLevel;
  status: AgentActionPlanStatus;
  requiresConfirmation: boolean;
  actions: AgentAction[];
  createdAt: string;
  confirmedAt?: string;
  executedAt?: string;
  expiresAt?: string;
}

export interface CreateActionPlanInput {
  workspaceId: string;
  sessionId?: string;
  agentRunId?: string;
  userMessageId?: string;
  userMessage: string;
  understanding: string;
  summary: string;
  riskLevel: AgentRiskLevel;
  actions: AgentAction[];
}
