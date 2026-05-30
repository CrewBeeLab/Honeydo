import type { FastifyInstance } from "fastify";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { nowIso } from "../../shared/time";

const receivedBeeLoopEvents: Array<Record<string, unknown>> = [];

export function registerHarnessCallbacksRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.post("/runs/:runId/events", async (request, reply) => {
    const { runId } = request.params as { runId: string };
    const event = {
      runId,
      ...(request.body as Record<string, unknown>),
      receivedAt: nowIso(),
    };
    receivedBeeLoopEvents.push(event);
    persistBeeLoopEvent(productStore, runId, event);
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
    persistBeeLoopEvent(productStore, runId, event);
    return { accepted: true, runId };
  });
}

export function listReceivedBeeLoopEvents(): Array<Record<string, unknown>> {
  return [...receivedBeeLoopEvents];
}

function persistBeeLoopEvent(productStore: PlanBeeProductStore, runId: string, event: Record<string, unknown>): void {
  const run = findAgentRun(productStore, runId);
  if (!run) return;
  const eventType = typeof event.type === "string" ? event.type : typeof event.eventType === "string" ? event.eventType : "beeloop.event";
  const eventId = createTimestampedId("agent_run_event");
  productStore.agentRunEvents.set(eventId, {
    id: eventId,
    workspaceId: run.workspaceId,
    agentRunId: run.id,
    eventType,
    payload: event,
    createdAt: nowIso(),
  });
  const status = statusFromEvent(eventType, event.payload);
  if (status) productStore.agentRuns.set(run.id, { ...run, status, completedAt: status === "completed" || status === "failed" || status === "cancelled" ? nowIso() : run.completedAt, error: getError(event.payload) ?? run.error });
}

function findAgentRun(productStore: PlanBeeProductStore, runId: string) {
  return Array.from(productStore.agentRuns.values()).find((run) => run.id === runId || run.beeloopRunId === runId);
}

function statusFromEvent(eventType: string, payload: unknown): "running" | "completed" | "failed" | "cancelled" | undefined {
  if (eventType === "run.started") return "running";
  if (eventType === "run.completed") return "completed";
  if (eventType === "run.failed") return "failed";
  if (eventType === "run.cancelled") return "cancelled";
  if (payload && typeof payload === "object" && "status" in payload) {
    const status = (payload as { status?: unknown }).status;
    if (status === "running" || status === "completed" || status === "failed" || status === "cancelled") return status;
  }
  return undefined;
}

function getError(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const error = (payload as { error?: unknown }).error;
  return typeof error === "string" ? error : undefined;
}
