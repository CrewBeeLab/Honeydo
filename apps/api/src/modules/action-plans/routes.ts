import type { FastifyInstance } from "fastify";
import { confirmAndExecuteActionPlan } from "../../domain/action-plan.service";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { getWorkspaceId } from "../../shared/request-context";

export function registerActionPlanRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/:planId", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const workspaceId = getWorkspaceId(request);
    const plan = productStore.actionPlans.get(planId);
    if (!plan || plan.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    return plan;
  });

  app.post("/:planId/confirm", async (request, reply) => {
    try {
      const { planId } = request.params as { planId: string };
      const plan = productStore.actionPlans.get(planId);
      if (!plan || plan.workspaceId !== getWorkspaceId(request)) {
        reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
        return;
      }
      return await confirmAndExecuteActionPlan(productStore, planId);
    } catch (error) {
      const message = error instanceof Error ? error.message : "ActionPlan confirmation failed";
      reply.status(409).send(apiError("ACTION_PLAN_NOT_CONFIRMABLE", message));
      return;
    }
  });

  app.post("/:planId/cancel", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const workspaceId = getWorkspaceId(request);
    const plan = productStore.actionPlans.get(planId);
    if (!plan || plan.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    const cancelled = { ...plan, status: "cancelled" as const };
    productStore.actionPlans.set(plan.id, cancelled);
    return cancelled;
  });

  app.post("/:planId/revise", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const workspaceId = getWorkspaceId(request);
    const plan = productStore.actionPlans.get(planId);
    if (!plan || plan.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    if (plan.status !== "pending_confirmation") {
      reply.status(409).send(apiError("ACTION_PLAN_NOT_REVISABLE", "Only pending ActionPlans can be revised"));
      return;
    }
    const body = request.body as Partial<typeof plan>;
    const revised = {
      ...plan,
      understanding: body.understanding ?? plan.understanding,
      summary: body.summary ?? plan.summary,
      actions: body.actions ?? plan.actions,
    };
    productStore.actionPlans.set(plan.id, revised);
    return revised;
  });
}
