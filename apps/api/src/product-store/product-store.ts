import type { AgentActionPlan, AdvisorSkill, ChatMessage, ChatSession, MarkdownDocument, TodoItem } from "@planbee/shared";

export interface PlanBeeProductStore {
  todos: Map<string, TodoItem>;
  docs: Map<string, MarkdownDocument>;
  actionPlans: Map<string, AgentActionPlan>;
  chatSessions: Map<string, ChatSession>;
  chatMessages: Map<string, ChatMessage>;
  skills: Map<string, AdvisorSkill>;
  flush?: () => Promise<void>;
  transaction?: <T>(work: () => T | Promise<T>) => Promise<T>;
  close?: () => Promise<void>;
}
