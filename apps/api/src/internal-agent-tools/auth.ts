import type { FastifyReply, FastifyRequest } from "fastify";
import { apiError } from "../shared/errors";

export function requireAgentToolAuth(request: FastifyRequest, reply: FastifyReply): boolean {
  const expectedToken = process.env.PLANBEE_AGENT_TOOL_TOKEN;

  if (!expectedToken) {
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
