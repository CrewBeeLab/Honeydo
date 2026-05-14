import type { FastifyInstance, FastifyRequest } from "fastify";
import type { PlanBeeProductStore } from "../../product-store/in-memory-product-store";

export function registerCouncilRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/skills", async () => {
    return { items: Array.from(productStore.skills.values()).filter((skill) => skill.enabled) };
  });

  app.get("/sessions", async () => ({ items: [] }));

  app.post("/sessions", async (_request, reply) => {
    reply.status(201).send({ id: `council_${Date.now()}`, mode: "decision-skill" });
  });

  app.post("/messages", async (request) => {
    const sessionId = (request.body as { sessionId?: string }).sessionId ?? `council_${Date.now()}`;
    return createCouncilSkillResponse(sessionId, request);
  });

  app.post("/sessions/:sessionId/messages", async (request) => {
    const { sessionId } = request.params as { sessionId: string };
    return createCouncilSkillResponse(sessionId, request);
  });
}

function createCouncilSkillResponse(sessionId: string, request: FastifyRequest): Record<string, unknown> {
  const body = request.body as { message?: string; skillId?: string };
  return {
    sessionId,
    skillId: body.skillId,
    role: "skill",
    content: "我的建议是先明确用户价值与风险，再决定是否进入行动项；Council 不会直接修改 Todo。",
  };
}
