import { Router, type Request, type Response } from "express";
import { confirmAndExecuteActionPlan } from "../../domain/action-plan.service";
import type { PlanBeeStore } from "../../store/in-memory-store";

export function createActionPlanRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.get("/:planId", (request: Request, response: Response) => {
    const plan = store.actionPlans.get(request.params.planId);
    if (!plan) {
      response.status(404).json({ error: { code: "ACTION_PLAN_NOT_FOUND", message: "ActionPlan not found" } });
      return;
    }
    response.json(plan);
  });

  router.post("/:planId/confirm", (request: Request, response: Response) => {
    try {
      response.json(confirmAndExecuteActionPlan(store, request.params.planId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "ActionPlan confirmation failed";
      response.status(409).json({ error: { code: "ACTION_PLAN_NOT_CONFIRMABLE", message } });
    }
  });

  router.post("/:planId/cancel", (request: Request, response: Response) => {
    const plan = store.actionPlans.get(request.params.planId);
    if (!plan) {
      response.status(404).json({ error: { code: "ACTION_PLAN_NOT_FOUND", message: "ActionPlan not found" } });
      return;
    }
    const cancelled = { ...plan, status: "cancelled" as const };
    store.actionPlans.set(plan.id, cancelled);
    response.json(cancelled);
  });

  router.post("/:planId/revise", (request: Request, response: Response) => {
    const plan = store.actionPlans.get(request.params.planId);
    if (!plan) {
      response.status(404).json({ error: { code: "ACTION_PLAN_NOT_FOUND", message: "ActionPlan not found" } });
      return;
    }
    if (plan.status !== "pending_confirmation") {
      response.status(409).json({ error: { code: "ACTION_PLAN_NOT_REVISABLE", message: "Only pending ActionPlans can be revised" } });
      return;
    }
    const body = request.body as Partial<typeof plan>;
    const revised = {
      ...plan,
      understanding: body.understanding ?? plan.understanding,
      summary: body.summary ?? plan.summary,
      actions: body.actions ?? plan.actions,
    };
    store.actionPlans.set(plan.id, revised);
    response.json(revised);
  });

  return router;
}
