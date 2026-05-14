import type { FastifyInstance } from "fastify";
import { confirmAndExecuteActionPlan } from "../../domain/action-plan.service";
import type { PlanBeeProductStore } from "../../product-store/in-memory-product-store";

export function registerActionPlanRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/:planId", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const plan = productStore.actionPlans.get(planId);
    if (!plan) {
      reply.status(404).send({ error: { code: "ACTION_PLAN_NOT_FOUND", message: "ActionPlan not found" } });
      return;
    }
    return plan;
  });

  app.post("/:planId/confirm", async (request, reply) => {
    try {
      const { planId } = request.params as { planId: string };
      return confirmAndExecuteActionPlan(productStore, planId);
    } catch (error) {
      const message = error instanceof Error ? error.message : "ActionPlan confirmation failed";
      reply.status(409).send({ error: { code: "ACTION_PLAN_NOT_CONFIRMABLE", message } });
      return;
    }
  });

  app.post("/:planId/cancel", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const plan = productStore.actionPlans.get(planId);
    if (!plan) {
      reply.status(404).send({ error: { code: "ACTION_PLAN_NOT_FOUND", message: "ActionPlan not found" } });
      return;
    }
    const cancelled = { ...plan, status: "cancelled" as const };
    productStore.actionPlans.set(plan.id, cancelled);
    return cancelled;
  });

  app.post("/:planId/revise", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const plan = productStore.actionPlans.get(planId);
    if (!plan) {
      reply.status(404).send({ error: { code: "ACTION_PLAN_NOT_FOUND", message: "ActionPlan not found" } });
      return;
    }
    if (plan.status !== "pending_confirmation") {
      reply.status(409).send({ error: { code: "ACTION_PLAN_NOT_REVISABLE", message: "Only pending ActionPlans can be revised" } });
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
