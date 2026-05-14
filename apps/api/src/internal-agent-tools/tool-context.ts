import type { FastifyRequest } from "fastify";

export interface AgentToolContext {
  workspaceId: string;
  actorUserId: string;
  agentId: string;
  agentRunId?: string;
  sessionId?: string;
  idempotencyKey?: string;
  capabilityToken?: string;
}

export function getAgentToolContext(request: FastifyRequest): AgentToolContext {
  return {
    workspaceId: getHeader(request, "x-workspace-id") ?? "default",
    actorUserId: getHeader(request, "x-actor-user-id") ?? "dev-user",
    agentId: getHeader(request, "x-agent-id") ?? "planbee-agent",
    agentRunId: getHeader(request, "x-agent-run-id") ?? undefined,
    sessionId: getHeader(request, "x-session-id") ?? undefined,
    idempotencyKey: getHeader(request, "x-idempotency-key") ?? undefined,
    capabilityToken: getHeader(request, "x-capability-token") ?? undefined,
  };
}

function getHeader(request: FastifyRequest, headerName: string): string | undefined {
  const value = request.headers[headerName.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

export function assertPlanBeeAgent(context: AgentToolContext): void {
  if (context.agentId !== "planbee-agent") {
    throw new Error(`Unsupported agent: ${context.agentId}`);
  }
}
