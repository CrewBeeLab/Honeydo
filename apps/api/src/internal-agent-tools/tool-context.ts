import type { FastifyRequest } from "fastify";
import { PLANBEE_AGENT_PACKAGE_IDS } from "./tool-names";

export interface AgentToolContext {
  workspaceId: string;
  actorUserId: string;
  agentPackageId: string;
  agentRunId?: string;
  sessionId?: string;
  idempotencyKey?: string;
  runPermissionBoundaryId?: string;
}

export function getAgentToolContext(request: FastifyRequest): AgentToolContext {
  return {
    workspaceId: getHeader(request, "x-waggle-workspace-id") ?? "default",
    actorUserId: getHeader(request, "x-waggle-actor-user-id") ?? "dev-user",
    agentPackageId: getHeader(request, "x-waggle-agent-package-id") ?? "planbee.todo-manager",
    agentRunId: getHeader(request, "x-waggle-run-id") ?? undefined,
    sessionId: getHeader(request, "x-waggle-session-id") ?? undefined,
    idempotencyKey: getHeader(request, "x-waggle-idempotency-key") ?? undefined,
    runPermissionBoundaryId: getHeader(request, "x-waggle-run-permission-boundary-id") ?? undefined,
  };
}

function getHeader(request: FastifyRequest, headerName: string): string | undefined {
  const value = request.headers[headerName.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

export function assertPlanBeeAgent(context: AgentToolContext): void {
  if (!PLANBEE_AGENT_PACKAGE_IDS.includes(context.agentPackageId as (typeof PLANBEE_AGENT_PACKAGE_IDS)[number])) {
    throw new Error(`Unsupported agent package: ${context.agentPackageId}`);
  }
}
