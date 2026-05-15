import type { FastifyInstance } from "fastify";
import { PLANBEE_AGENT_TOOL_NAMES } from "../../internal-agent-tools/tool-names";
import { listReceivedBeeLoopEvents } from "../harness-callbacks/routes";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";

export function registerDevRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/agent-package/planbee-agent", async () => {
    return {
      id: "planbee-agent",
      packagePath: "agent/planbee-agent/agent.manifest.yaml",
      modes: ["todo_manager", "decision_council", "doc_summarizer"],
      promptVisibility: "redacted",
    };
  });

  app.get("/tools", async () => {
    return { items: PLANBEE_AGENT_TOOL_NAMES };
  });

  app.get("/runs", async () => {
    return { items: listReceivedBeeLoopEvents() };
  });

  app.get("/action-plans/:planId/trace", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const plan = productStore.actionPlans.get(planId);
    if (!plan) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    return { plan, prompt: "redacted", toolCalls: "redacted" };
  });
}
