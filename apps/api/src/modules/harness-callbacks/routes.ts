import { Router, type Request, type Response } from "express";
import type { PlanBeeStore } from "../../store/in-memory-store";

const harnessEvents: Array<Record<string, unknown>> = [];

export function createHarnessCallbacksRouter(_store: PlanBeeStore): Router {
  const router = Router();

  router.post("/runs/:runId/events", (request: Request, response: Response) => {
    const event = {
      runId: request.params.runId,
      ...(request.body as Record<string, unknown>),
      receivedAt: new Date().toISOString(),
    };
    harnessEvents.push(event);
    response.status(202).json({ accepted: true, eventCount: harnessEvents.length });
  });

  router.patch("/runs/:runId/status", (request: Request, response: Response) => {
    const event = {
      runId: request.params.runId,
      type: "run.status.updated",
      payload: request.body,
      receivedAt: new Date().toISOString(),
    };
    harnessEvents.push(event);
    response.json({ accepted: true, runId: request.params.runId });
  });

  return router;
}

export function getHarnessEvents(): Array<Record<string, unknown>> {
  return [...harnessEvents];
}
