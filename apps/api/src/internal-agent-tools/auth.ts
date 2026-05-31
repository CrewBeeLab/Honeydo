import type { FastifyReply, FastifyRequest } from "fastify";
import { apiError } from "../shared/errors";

export function requireAgentToolAuth(request: FastifyRequest, reply: FastifyReply): boolean {
  const expectedToken = process.env.HONEYDO_AGENT_TOOL_TOKEN;

  if (!expectedToken) {
    if (process.env.NODE_ENV === "production") {
      reply.status(503).send(apiError("AGENT_TOOL_TOKEN_REQUIRED", "HONEYDO_AGENT_TOOL_TOKEN must be configured in production"));
      return false;
    }
    return true;
  }

  const authorizationHeader = request.headers.authorization;
  const authorization = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";

  if (token !== expectedToken) {
    reply.status(401).send(apiError("UNAUTHORIZED", "Invalid Agent Tool service token"));
    return false;
  }

  return true;
}
