import type { AgentActionPlan, AdvisorSkill, MarkdownDocument, TodoItem } from "@planbee/shared";

export interface PlanBeeProductStore {
  todos: Map<string, TodoItem>;
  docs: Map<string, MarkdownDocument>;
  actionPlans: Map<string, AgentActionPlan>;
  skills: Map<string, AdvisorSkill>;
}
