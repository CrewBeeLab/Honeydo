import type { FastifyReply, FastifyRequest } from "fastify";
import { apiError } from "../shared/errors";
import { claimIdempotencyKey } from "../shared/idempotency";
import { requireAgentToolAuth } from "./auth";
import { assertPlanBeeAgent, getAgentToolContext } from "./tool-context";

export function authorizeAgentToolRequest(request: FastifyRequest, reply: FastifyReply): boolean {
  if (!requireAgentToolAuth(request, reply)) {
    return false;
  }

  try {
    const context = getAgentToolContext(request);
    assertPlanBeeAgent(context);
    if (!claimIdempotencyKey(context.idempotencyKey)) {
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
