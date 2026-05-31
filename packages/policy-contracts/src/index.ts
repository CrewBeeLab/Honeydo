export type PermissionDecision = "allow" | "ask" | "deny";

export type PlanBeeAgentPackageId = "planbee.todo-manager" | "planbee.decision-council" | "planbee.docs-assistant" | "planbee.chat-assistant";

export interface RunPermissionBoundaryClaims {
  runId: string;
  runPermissionBoundaryId: string;
  agentPackageId: PlanBeeAgentPackageId;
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
  "waggle.*",
  "agent_package.*",
  "prompt.update",
  "tool_manifest.update",
  "permission_policy.update",
  "action_plans.execute_confirmed",
] as const;
