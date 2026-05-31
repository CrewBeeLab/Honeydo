const HONEYDO_WORKER_QUEUE_NAMES = [
  "embedding.generate",
  "dedupe.batch_check",
  "doc.summarize",
  "chat.to_markdown",
  "agent_event.retry",
  "audit.archive",
  "object_export",
] as const;

export type HoneydoWorkerQueueName = (typeof HONEYDO_WORKER_QUEUE_NAMES)[number];

export function listPlannedQueues(): readonly HoneydoWorkerQueueName[] {
  return HONEYDO_WORKER_QUEUE_NAMES;
}

if (process.env.NODE_ENV !== "test") {
  console.log("Honeydo worker scaffold ready", { plannedQueues: HONEYDO_WORKER_QUEUE_NAMES });
}
