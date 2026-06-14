import type { AgentActionPlan, AdvisorSkill, ChatMessage, ChatSession, MarkdownDocument, TodoItem, PriorityConfig, TypeConfig, AgentBehaviorConfig, DuplicateMatch } from "@honeydo/shared";
import type { DedupeCandidateInput, DedupeOptions } from "../domain/todo-dedupe-contract";

export interface AuditEventRecord {
  id: string;
  workspaceId: string;
  actorType: "user" | "agent" | "service";
  eventType: string;
  targetType?: string;
  targetId?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export interface DedupeFeedbackRecord {
  id: string;
  workspaceId: string;
  candidateHash: string;
  candidatePayload: Record<string, unknown>;
  existingTodoId?: string;
  similarity?: number;
  reason?: string;
  matchedFields: string[];
  suggestedAction: "skip" | "merge" | "create_new" | "ask_user";
  userDecision?: "skip" | "create_new" | "edit";
  actionPlanId?: string;
  createdAt: string;
  decidedAt?: string;
}

export type AgentRunStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
export type AgentToolCallStatus = "started" | "completed" | "denied" | "failed";

export interface AgentRunRecord {
  id: string;
  workspaceId: string;
  sessionId: string;
  agentId: string;
  mode: string;
  status: AgentRunStatus;
  actorUserId: string;
  waggleRunId?: string;
  input: Record<string, unknown>;
  context?: Record<string, unknown>;
  error?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface AgentRunEventRecord {
  id: string;
  workspaceId: string;
  agentRunId: string;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AgentToolCallRecord {
  id: string;
  workspaceId: string;
  agentRunId: string;
  toolName: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  status: AgentToolCallStatus;
  deniedReason?: string;
  idempotencyKey: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface IdempotencyKeyRecord {
  key: string;
  workspaceId: string;
  status: "claimed" | "completed" | "failed";
  agentRunId?: string;
  toolCallId?: string;
  actionPlanId?: string;
  response?: Record<string, unknown>;
  createdAt: string;
  completedAt?: string;
  expiresAt?: string;
}

export interface HoneydoProductStore {
  todos: Map<string, TodoItem>;
  docs: Map<string, MarkdownDocument>;
  actionPlans: Map<string, AgentActionPlan>;
  chatSessions: Map<string, ChatSession>;
  chatMessages: Map<string, ChatMessage>;
  skills: Map<string, AdvisorSkill>;
  priorities: Map<string, PriorityConfig>;
  types: Map<string, TypeConfig>;
  agentBehavior: Map<string, AgentBehaviorConfig>;
  auditLogs: Map<string, AuditEventRecord>;
  dedupeFeedback: Map<string, DedupeFeedbackRecord>;
  agentRuns: Map<string, AgentRunRecord>;
  agentRunEvents: Map<string, AgentRunEventRecord>;
  agentToolCalls: Map<string, AgentToolCallRecord>;
  idempotencyKeys: Map<string, IdempotencyKeyRecord>;
  findSemanticTodoDuplicates?: (candidate: DedupeCandidateInput, options?: DedupeOptions) => Promise<DuplicateMatch[]>;
  flush?: () => Promise<void>;
  transaction?: <T>(work: () => T | Promise<T>) => Promise<T>;
  close?: () => Promise<void>;
}
