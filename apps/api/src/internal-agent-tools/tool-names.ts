import type { PlanBeeAgentPackageId } from "@planbee/policy-contracts";

export const PLANBEE_AGENT_TOOL_NAMES = [
  "todos.search",
  "todos.get",
  "settings.get_taxonomy",
  "todos.build_candidate",
  "dedupe.check",
  "action_plans.create",
  "docs.draft_from_chat",
  "docs.draft_decision_note",
  "docs.propose_link_todos",
] as const;

export type PlanBeeAgentToolName = (typeof PLANBEE_AGENT_TOOL_NAMES)[number];

export const PLANBEE_AGENT_PACKAGE_IDS = [
  "planbee.todo-manager",
  "planbee.decision-council",
  "planbee.docs-assistant",
  "planbee.chat-assistant",
] as const satisfies readonly PlanBeeAgentPackageId[];

export type { PlanBeeAgentPackageId };

export const PLANBEE_CAP_TOOL_ALIASES = [
  "planbee.todos.search",
  "planbee.todos.get",
  "planbee.settings.get_taxonomy",
  "planbee.todos.build_candidate",
  "planbee.dedupe.check",
  "planbee.action_plans.create",
  "planbee.docs.draft_from_chat",
  "planbee.docs.draft_decision_note",
  "planbee.docs.propose_link_todos",
] as const;

export type PlanBeeCapToolAlias = (typeof PLANBEE_CAP_TOOL_ALIASES)[number];
