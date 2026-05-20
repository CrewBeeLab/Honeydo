export type TodoStatus = "active" | "in_progress" | "waiting" | "done" | "archived";
export type TodoPriority = "P1" | "P2" | "P3" | "P4";
export type TodoCreatedVia = "manual" | "agent" | "import" | "api";

export interface TodoItem {
  id: string;
  workspaceId: string;
  title: string;
  description?: string;
  status: TodoStatus;
  priority: TodoPriority;
  type: string;
  category?: string;
  dueAt?: string;
  links: Array<{ title: string; url: string }>;
  sourceRawText?: string;
  sourceSessionId?: string;
  sourceDocId?: string;
  createdVia: TodoCreatedVia;
  linkedDocIds: string[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  archivedAt?: string;
  deletedAt?: string;
}

export type CandidateStatus = "pending" | "accepted" | "rejected" | "duplicate" | "created";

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
  links?: Array<{ title: string; url: string }>;
  sourceRawText?: string;
  sourceSessionId?: string;
  sourceDocId?: string;
  linkedDocIds?: string[];
}

export type AgentActionPayload = Record<string, unknown> & Partial<CreateTodoPayload>;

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

export type AgentActionPlanStatus = "pending_confirmation" | "confirmed" | "executing" | "executed" | "cancelled" | "expired" | "failed";

export interface AgentActionPlan {
  id: string;
  workspaceId: string;
  sessionId?: string;
  agentRunId?: string;
  userMessageId?: string;
  userMessage: string;
  understanding: string;
  summary: string;
  riskLevel: "low" | "medium" | "high";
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
  userMessage: string;
  understanding: string;
  summary: string;
  riskLevel: "low" | "medium" | "high";
  actions: AgentAction[];
}

export type ChatMode = "todo-agent" | "decision-skill" | "todo_manager" | "decision_council" | "doc_summarizer";
export type ChatRole = "user" | "agent" | "skill" | "system";
export type MessageType = "text" | "understanding" | "candidate" | "duplicate" | "confirmation" | "execution_result" | "doc_preview" | "skill_response";

export interface ChatSession {
  id: string;
  workspaceId: string;
  mode: ChatMode;
  title: string;
  skillId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: ChatRole;
  content: string;
  messageType: MessageType;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export type MarkdownDocumentSourceType = "agent_chat" | "decision_council" | "manual" | "idea_note";

export interface MarkdownDocument {
  id: string;
  workspaceId: string;
  title: string;
  content: string;
  sourceType: MarkdownDocumentSourceType;
  sourceSessionId?: string;
  linkedTodoIds: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface AdvisorSkill {
  id: string;
  name: string;
  shortName: string;
  description: string;
  bestFor: string[];
  style: string;
  disclaimer: string;
  enabled: boolean;
}

export interface PriorityConfig {
  code: TodoPriority;
  name: string;
  rank: number;
  isDefault?: boolean;
}

export interface TypeConfig {
  id: string;
  name: string;
  sortOrder: number;
  description?: string;
}

export interface AgentBehaviorConfig {
  id: string;
  workspaceId: string;
  dedupeThreshold: number;
  writeConfirmationRequired: true;
  deleteSecondConfirm: boolean;
}

export const PLANBEE_PRODUCT_POSITIONING = {
  oneLine: "Agent-native Todo and decision-assistance workbench",
  userPromise: "把混乱想法，变成清晰行动。",
  ordinaryNavigation: ["Todos", "Agent", "Council", "Docs"],
  weakNavigation: ["Settings"],
  defaultRoute: "/todos",
  redLines: [
    "Agent writes require user confirmation through ActionPlan.",
    "New Todo creation requires dedupe before final write.",
    "Council must not directly modify Todo data.",
    "Candidates and Reviews are chat cards, not ordinary pages.",
    "Harness and package internals are hidden behind Developer Mode.",
  ],
} as const;
