import { Router, type Request, type Response } from "express";
import { createActionPlan } from "../../domain/action-plan.service";
import type { PlanBeeStore } from "../../store/in-memory-store";

export function createAgentRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.post("/sessions", (_request: Request, response: Response) => {
    response.status(201).json({ id: `session_${Date.now()}`, mode: "todo-agent" });
  });

  router.post("/messages", (request: Request, response: Response) => {
    const body = request.body as { sessionId?: string; message?: string };
    request.params.sessionId = body.sessionId ?? `session_${Date.now()}`;
    handleAgentMessage(store, request, response);
  });

  router.post("/sessions/:sessionId/messages", (request: Request, response: Response) => {
    handleAgentMessage(store, request, response);
  });

  router.get("/sessions/:sessionId/events", (_request: Request, response: Response) => {
    response.setHeader("Content-Type", "text/event-stream");
    response.write("event: ready\ndata: {}\n\n");
    response.end();
  });

  return router;
}

function handleAgentMessage(store: PlanBeeStore, request: Request, response: Response): void {
    const body = request.body as { message?: string };
    const title = body.message?.trim() || "未命名待办";
    const plan = createActionPlan(store, {
      workspaceId: "default",
      sessionId: request.params.sessionId,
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

    response.json({
      sessionId: request.params.sessionId,
      reply: "我已准备好候选待办；确认前不会写入数据库。",
      cards: [
        { type: "understanding", payload: { text: plan.understanding } },
        { type: "action_plan", payload: plan },
      ],
      actionPlanId: plan.id,
    });
}
