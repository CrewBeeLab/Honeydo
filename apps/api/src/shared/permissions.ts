export type ToolScope = "todos:read" | "todos:candidate" | "settings:read" | "dedupe:read" | "docs:draft" | "docs:link_proposal" | "action_plans:create";

export const PLANBEE_TOOL_SCOPES: Record<string, ToolScope> = {
  "todos.search": "todos:read",
  "todos.get": "todos:read",
  "todos.build_candidate": "todos:candidate",
  "settings.get_taxonomy": "settings:read",
  "dedupe.check": "dedupe:read",
  "docs.draft_from_chat": "docs:draft",
  "docs.draft_decision_note": "docs:draft",
  "docs.propose_link_todos": "docs:link_proposal",
  "action_plans.create": "action_plans:create",
};
