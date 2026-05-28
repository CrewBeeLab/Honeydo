import type { AgentActionPlan, AdvisorSkill, ChatMessage, ChatSession, MarkdownDocument, TodoItem, PriorityConfig, TypeConfig, AgentBehaviorConfig, DuplicateMatch } from "@planbee/shared";
import type { DedupeCandidateInput, DedupeOptions } from "../domain/dedupe.service";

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

export interface PlanBeeProductStore {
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
  findSemanticTodoDuplicates?: (candidate: DedupeCandidateInput, options?: DedupeOptions) => Promise<DuplicateMatch[]>;
  flush?: () => Promise<void>;
  transaction?: <T>(work: () => T | Promise<T>) => Promise<T>;
  close?: () => Promise<void>;
}
