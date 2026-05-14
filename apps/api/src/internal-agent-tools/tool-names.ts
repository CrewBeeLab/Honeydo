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
