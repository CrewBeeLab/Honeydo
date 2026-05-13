import type { NextFunction, Request, Response } from "express";

export function requireAgentToolAuth(request: Request, response: Response, next: NextFunction): void {
  const expectedToken = process.env.PLANBEE_AGENT_TOOL_TOKEN;

  if (!expectedToken) {
    next();
    return;
  }

  const authorization = request.header("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";

  if (token !== expectedToken) {
    response.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid Agent Tool service token" } });
    return;
  }

  next();
}
