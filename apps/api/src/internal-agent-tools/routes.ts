import { Router, type Request, type Response } from "express";
import { createActionPlan } from "../domain/action-plan.service";
import type { CreateActionPlanInput } from "@planbee/shared";
import type { PlanBeeStore } from "../store/in-memory-store";
import { requireAgentToolAuth } from "./auth";
import { assertPlanBeeAgent, getAgentToolContext } from "./tool-context";
import { claimIdempotencyKey } from "../shared/idempotency";

export function createInternalAgentToolsRouter(store: PlanBeeStore): Router {
  const router = Router();
  router.use(requireAgentToolAuth);
  router.use((request: Request, response: Response, next) => {
    try {
      const context = getAgentToolContext(request);
      assertPlanBeeAgent(context);
      if (!claimIdempotencyKey(context.idempotencyKey)) {
        response.status(409).json({ error: { code: "IDEMPOTENCY_CONFLICT", message: "Duplicate idempotency key" } });
        return;
      }
      next();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tool context rejected";
      response.status(403).json({ error: { code: "TOOL_CALL_DENIED", message } });
    }
  });

  router.post("/todos.search", (request: Request, response: Response) => {
    const body = request.body as { query?: string; limit?: number };
    const query = body.query?.toLowerCase() ?? "";
    const limit = body.limit ?? 10;
    const items = Array.from(store.todos.values())
      .filter((todo) => !query || todo.title.toLowerCase().includes(query) || (todo.description ?? "").toLowerCase().includes(query))
      .slice(0, limit);
    response.json({ items });
  });

  router.post("/todos.get", (request: Request, response: Response) => {
    const todoId = (request.body as { todoId?: string }).todoId;
    const todo = todoId ? store.todos.get(todoId) : undefined;
    if (!todo || todo.deletedAt) {
      response.status(404).json({ error: { code: "TODO_NOT_FOUND", message: "Todo not found" } });
      return;
    }
    response.json(todo);
  });

  router.post("/settings.get_taxonomy", (_request: Request, response: Response) => {
    response.json({
      priorities: ["P1", "P2", "P3", "P4"],
      types: ["整理", "开发", "沟通", "评审", "决策"],
      writeConfirmationRequired: true,
      dedupeRequiredBeforeCreate: true,
    });
  });

  router.post("/todos.build_candidate", (request: Request, response: Response) => {
    const sourceRawText = (request.body as { sourceRawText?: string }).sourceRawText?.trim() ?? "";
    response.json({
      candidates: sourceRawText
        ? [
            {
              id: `candidate_${Date.now()}`,
              title: sourceRawText.slice(0, 80),
              description: sourceRawText,
              priority: "P3",
              type: "整理",
              sourceRawText,
              confidence: 0.72,
              status: "pending",
            },
          ]
        : [],
    });
  });

  router.post("/dedupe.check", (request: Request, response: Response) => {
    const body = request.body as { candidate?: { title?: string } };
    const candidateTitle = body.candidate?.title?.toLowerCase() ?? "";
    const matches = Array.from(store.todos.values())
      .filter((todo) => candidateTitle && todo.title.toLowerCase() === candidateTitle)
      .map((todo) => ({
        existingTodoId: todo.id,
        existingTitle: todo.title,
        similarity: 0.95,
        reason: "标题完全一致，需用户确认是否重复。",
        matchedFields: ["title"],
        suggestedAction: "ask_user",
      }));
    response.json({ matches });
  });

  router.post("/action_plans.create", (request: Request, response: Response) => {
    const plan = createActionPlan(store, request.body as CreateActionPlanInput);
    response.status(201).json(plan);
  });

  router.post("/docs.draft_from_chat", (request: Request, response: Response) => {
    const title = (request.body as { title?: string }).title ?? "PlanBee Agent Summary";
    response.json({ title, content: `# ${title}\n\n## 摘要\n\n待根据聊天内容补充。\n`, sourceType: "agent_chat" });
  });

  router.post("/docs.draft_decision_note", (request: Request, response: Response) => {
    const title = (request.body as { title?: string }).title ?? "Decision Note";
    response.json({ title, content: `# ${title}\n\n## 决策问题\n\n## 关键判断\n\n## 风险\n\n## 后续建议\n`, sourceType: "decision_council" });
  });

  router.post("/docs.propose_link_todos", (_request: Request, response: Response) => {
    response.json({ todoIds: [] });
  });

  return router;
}
