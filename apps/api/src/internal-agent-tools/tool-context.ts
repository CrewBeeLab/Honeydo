import type { Request } from "express";

export interface AgentToolContext {
  workspaceId: string;
  actorUserId: string;
  agentId: string;
  agentRunId?: string;
  sessionId?: string;
  idempotencyKey?: string;
}

export function getAgentToolContext(request: Request): AgentToolContext {
  return {
    workspaceId: request.header("x-workspace-id") ?? "default",
    actorUserId: request.header("x-actor-user-id") ?? "dev-user",
    agentId: request.header("x-agent-id") ?? "planbee-agent",
    agentRunId: request.header("x-agent-run-id") ?? undefined,
    sessionId: request.header("x-session-id") ?? undefined,
    idempotencyKey: request.header("x-idempotency-key") ?? undefined,
  };
}

export function assertPlanBeeAgent(context: AgentToolContext): void {
  if (context.agentId !== "planbee-agent") {
    throw new Error(`Unsupported agent: ${context.agentId}`);
  }
}
