export type ToolScope = "todos:read" | "dedupe:read" | "docs:draft" | "action_plans:create" | "action_plans:execute";

export const PLANBEE_TOOL_SCOPES: Record<string, ToolScope> = {
  "todos.search": "todos:read",
  "todos.get": "todos:read",
  "dedupe.check": "dedupe:read",
  "docs.draft_from_chat": "docs:draft",
  "docs.draft_decision_note": "docs:draft",
  "action_plans.create": "action_plans:create",
  "action_plans.execute_confirmed": "action_plans:execute",
};
