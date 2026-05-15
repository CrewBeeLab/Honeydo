import type { FastifyInstance } from "fastify";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { nowIso } from "../../shared/time";

const receivedBeeLoopEvents: Array<Record<string, unknown>> = [];

export function registerHarnessCallbacksRoutes(app: FastifyInstance, _productStore: PlanBeeProductStore): void {
  app.post("/runs/:runId/events", async (request, reply) => {
    const { runId } = request.params as { runId: string };
    const event = {
      runId,
      ...(request.body as Record<string, unknown>),
      receivedAt: nowIso(),
    };
    receivedBeeLoopEvents.push(event);
    reply.status(202).send({ accepted: true, eventCount: receivedBeeLoopEvents.length });
  });

  app.patch("/runs/:runId/status", async (request) => {
    const { runId } = request.params as { runId: string };
    const event = {
      runId,
      type: "run.status.updated",
      payload: request.body,
      receivedAt: nowIso(),
    };
    receivedBeeLoopEvents.push(event);
    return { accepted: true, runId };
  });
}

export function listReceivedBeeLoopEvents(): Array<Record<string, unknown>> {
  return [...receivedBeeLoopEvents];
}
