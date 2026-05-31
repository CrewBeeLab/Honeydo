import type { HoneydoAgentPackageId } from "@honeydo/policy-contracts";

export const HONEYDO_AGENT_TOOL_NAMES = [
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

export type HoneydoAgentToolName = (typeof HONEYDO_AGENT_TOOL_NAMES)[number];

export const HONEYDO_AGENT_PACKAGE_IDS = [
  "honeydo.todo-manager",
  "honeydo.decision-council",
  "honeydo.docs-assistant",
  "honeydo.chat-assistant",
] as const satisfies readonly HoneydoAgentPackageId[];

export type { HoneydoAgentPackageId };

export const HONEYDO_CAP_TOOL_ALIASES = [
  "honeydo.todos.search",
  "honeydo.todos.get",
  "honeydo.settings.get_taxonomy",
  "honeydo.todos.build_candidate",
  "honeydo.dedupe.check",
  "honeydo.action_plans.create",
  "honeydo.docs.draft_from_chat",
  "honeydo.docs.draft_decision_note",
  "honeydo.docs.propose_link_todos",
] as const;

export type HoneydoCapToolAlias = (typeof HONEYDO_CAP_TOOL_ALIASES)[number];
