import { Router, type Request, type Response } from "express";
import { createActionPlan } from "../domain/action-plan.service";
import type { CreateActionPlanInput } from "@planbee/shared";
import type { PlanBeeStore } from "../store/in-memory-store";

export function createInternalAgentToolsRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.post("/todos.search", (request: Request, response: Response) => {
    const body = request.body as { query?: string; limit?: number };
    const query = body.query?.toLowerCase() ?? "";
    const limit = body.limit ?? 10;
    const items = Array.from(store.todos.values())
      .filter((todo) => !query || todo.title.toLowerCase().includes(query) || (todo.description ?? "").toLowerCase().includes(query))
      .slice(0, limit);
    response.json({ items });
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

  return router;
}
