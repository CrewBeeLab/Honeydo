import type { AgentPackageRef } from "../port/agent-harness-port";

export const PLANBEE_PRODUCT_INTEGRATION_ID = "planbee" as const;

export const PLANBEE_AGENT_PACKAGE_REFS = [
  { id: "planbee.todo-manager", version: "0.3.0" },
  { id: "planbee.decision-council", version: "0.3.0" },
  { id: "planbee.docs-assistant", version: "0.3.0" },
  { id: "planbee.chat-assistant", version: "0.3.0" },
] as const satisfies readonly AgentPackageRef[];

export const PLANBEE_FORBIDDEN_AGENT_TOOL_PATTERNS = [
  "database.*",
  "shell.*",
  "fs.*",
  "network.*",
  "permission.*",
  "package.*",
  "waggle.*",
  "product.api.call",
  "execute_anything",
  "manage_everything",
  "raw_sql",
] as const;

export function validatePlanBeeAgentHarnessContract(sourceText: string): string[] {
  const issues: string[] = [];
  for (const forbidden of ["CapabilityToken", "capabilityToken", "allowedAgents", "allowedModes", "agentId + mode", "product.api.call", "execute_anything", "manage_everything", "raw_sql"]) {
    if (sourceText.includes(forbidden)) issues.push(`Forbidden Agent Harness contract term found: ${forbidden}`);
  }
  return issues;
}
