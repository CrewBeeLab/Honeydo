import type { FastifyReply, FastifyRequest } from "fastify";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { apiError } from "../shared/errors";
import { claimIdempotencyKey } from "../shared/idempotency";
import { requireAgentToolAuth } from "./auth";
import { assertPlanBeeAgent, getAgentToolContext } from "./tool-context";

export function authorizeAgentToolRequest(productStore: PlanBeeProductStore, request: FastifyRequest, reply: FastifyReply): boolean {
  if (!requireAgentToolAuth(request, reply)) {
    return false;
  }

  try {
    const context = getAgentToolContext(request);
    assertPlanBeeAgent(context);
    if (!claimIdempotencyKey(productStore, context.idempotencyKey, { workspaceId: context.workspaceId, agentRunId: context.agentRunId, toolCallId: getToolCallId(request), actionPlanId: undefined })) {
      reply.status(409).send(apiError("IDEMPOTENCY_CONFLICT", "Duplicate idempotency key"));
      return false;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Tool context rejected";
    reply.status(403).send(apiError("TOOL_CALL_DENIED", message));
    return false;
  }

  return true;
}

function getToolCallId(request: FastifyRequest): string | undefined {
  const header = request.headers["x-waggle-tool-call-id"];
  const value = Array.isArray(header) ? header[0] : header;
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
