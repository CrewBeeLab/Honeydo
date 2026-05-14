export type PermissionDecision = "allow" | "ask" | "deny";

export type PlanBeeAgentMode = "todo_manager" | "decision_council" | "doc_summarizer";

export interface CapabilityTokenClaims {
  runId: string;
  agentId: "planbee-agent";
  mode: PlanBeeAgentMode;
  workspaceId: string;
  actorUserId: string;
  allowedTools: string[];
  deniedTools: string[];
  expiresAt: string;
}

export interface ToolPermissionRule {
  tool: string;
  decision: PermissionDecision;
  requiresUserConfirmation?: boolean;
  reason?: string;
}

export const PLANBEE_AGENT_DENIED_TOOL_PATTERNS = [
  "fs.*",
  "shell.*",
  "network.*",
  "database.*",
  "redis.*",
  "object_store.*",
  "settings.update",
  "harness.*",
  "beeloop.*",
  "agent_package.*",
  "prompt.update",
  "tool_manifest.update",
  "permission_policy.update",
  "action_plans.execute_confirmed",
] as const;
