import type { FastifyReply, FastifyRequest } from "fastify";
import { apiError } from "./errors";

const DEFAULT_WORKSPACE_ID = "default";

export function getWorkspaceId(request: FastifyRequest): string {
  const header = request.headers["x-workspace-id"];
  const value = Array.isArray(header) ? header[0] : header;
  return typeof value === "string" && value.trim() ? value.trim() : DEFAULT_WORKSPACE_ID;
}

export function requireAppAuth(request: FastifyRequest, reply: FastifyReply): boolean {
  const expectedToken = process.env.HONEYDO_APP_TOKEN;
  if (!expectedToken) return true;

  const authorizationHeader = request.headers.authorization;
  const authorization = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
  if (token !== expectedToken) {
    reply.status(401).send(apiError("UNAUTHORIZED", "Invalid Honeydo application token"));
    return false;
  }
  return true;
}
