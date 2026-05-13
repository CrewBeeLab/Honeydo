import { Router, type Request, type Response } from "express";
import type { PlanBeeStore } from "../../store/in-memory-store";

export function createCouncilRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.get("/skills", (_request: Request, response: Response) => {
    response.json({ items: Array.from(store.skills.values()).filter((skill) => skill.enabled) });
  });

  router.post("/sessions", (_request: Request, response: Response) => {
    response.status(201).json({ id: `council_${Date.now()}`, mode: "decision-skill" });
  });

  router.post("/messages", (request: Request, response: Response) => {
    request.params.sessionId = (request.body as { sessionId?: string }).sessionId ?? `council_${Date.now()}`;
    handleCouncilMessage(request, response);
  });

  router.post("/sessions/:sessionId/messages", (request: Request, response: Response) => {
    handleCouncilMessage(request, response);
  });

  return router;
}

function handleCouncilMessage(request: Request, response: Response): void {
  const body = request.body as { message?: string; skillId?: string };
  response.json({
    sessionId: request.params.sessionId,
    skillId: body.skillId,
    role: "skill",
    content: "我的建议是先明确用户价值与风险，再决定是否进入行动项；Council 不会直接修改 Todo。",
  });
}
