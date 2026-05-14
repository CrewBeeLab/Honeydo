import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { createActionPlan } from "../../domain/action-plan.service";
import type { PlanBeeProductStore } from "../../product-store/in-memory-product-store";

export function registerAgentRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/sessions", async () => ({ items: [] }));

  app.post("/sessions", async (_request, reply) => {
    reply.status(201).send({ id: `session_${Date.now()}`, mode: "todo-agent" });
  });

  app.post("/messages", async (request, reply) => {
    const body = request.body as { sessionId?: string; message?: string };
    return createPendingTodoPlanFromAgentMessage(productStore, body.sessionId ?? `session_${Date.now()}`, request, reply);
  });

  app.get("/sessions/:sessionId", async (request) => {
    const { sessionId } = request.params as { sessionId: string };
    return { id: sessionId, mode: "todo-agent" };
  });

  app.post("/sessions/:sessionId/messages", async (request, reply) => {
    const { sessionId } = request.params as { sessionId: string };
    return createPendingTodoPlanFromAgentMessage(productStore, sessionId, request, reply);
  });

  app.get("/sessions/:sessionId/events", async (_request, reply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    reply.raw.write("event: ready\ndata: {}\n\n");
    reply.raw.end();
    return reply;
  });
}

function createPendingTodoPlanFromAgentMessage(productStore: PlanBeeProductStore, sessionId: string, request: FastifyRequest, reply: FastifyReply): void {
  const body = request.body as { message?: string };
  const title = body.message?.trim() || "未命名待办";
  const plan = createActionPlan(productStore, {
    workspaceId: "default",
    sessionId,
    userMessage: title,
    understanding: "我会先生成候选 Todo 与执行计划，等待你确认后再写入数据库。",
    summary: "新增 1 条候选待办",
    riskLevel: "low",
    actions: [
      {
        type: "create_todo",
        previewText: `新增：${title}`,
        payload: { title, priority: "P3", type: "整理", sourceRawText: body.message },
      },
    ],
  });

  reply.send({
    sessionId,
    reply: "我已准备好候选待办；确认前不会写入数据库。",
    cards: [
      { type: "understanding", payload: { text: plan.understanding } },
      { type: "action_plan", payload: plan },
    ],
    actionPlanId: plan.id,
  });
}
