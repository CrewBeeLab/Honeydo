import type { AgentActionPlan, AdvisorSkill, ChatMessage, ChatSession, MarkdownDocument, TodoItem, PriorityConfig, TypeConfig, AgentBehaviorConfig } from "@planbee/shared";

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
  flush?: () => Promise<void>;
  transaction?: <T>(work: () => T | Promise<T>) => Promise<T>;
  close?: () => Promise<void>;
}
