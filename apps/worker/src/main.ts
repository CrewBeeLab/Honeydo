const PLANBEE_WORKER_QUEUE_NAMES = [
  "embedding.generate",
  "dedupe.batch_check",
  "doc.summarize",
  "chat.to_markdown",
  "agent_event.retry",
  "audit.archive",
  "object_export",
] as const;

export type PlanBeeWorkerQueueName = (typeof PLANBEE_WORKER_QUEUE_NAMES)[number];

export function listPlannedQueues(): readonly PlanBeeWorkerQueueName[] {
  return PLANBEE_WORKER_QUEUE_NAMES;
}

if (process.env.NODE_ENV !== "test") {
  console.log("PlanBee worker scaffold ready", { plannedQueues: PLANBEE_WORKER_QUEUE_NAMES });
}
