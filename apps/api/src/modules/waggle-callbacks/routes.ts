import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AgentAction, AgentActionType, AgentRiskLevel } from "@honeydo/shared";
import { createActionPlan } from "../../domain/action-plan.service";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { createTimestampedId } from "../../shared/ids";
import { nowIso } from "../../shared/time";
import { appendChatMessage } from "../chat/chat-session-store";

const receivedWaggleEvents: Array<Record<string, unknown>> = [];

export function registerWaggleCallbacksRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.addHook("preHandler", async (request, reply) => {
    if (!authorizeWaggleCallbackRequest(request, reply)) return reply;
  });

  app.post("/runs/:runId/events", async (request, reply) => {
    const { runId } = request.params as { runId: string };
    const event = redactWaggleCallbackPayload({
      runId,
      ...(request.body as Record<string, unknown>),
      receivedAt: nowIso(),
    });
    if (isDuplicateEvent(productStore, runId, event)) {
      reply.status(202).send({ accepted: true, duplicate: true, eventCount: receivedWaggleEvents.length });
      return;
    }
    receivedWaggleEvents.push(event);
    persistWaggleEvent(productStore, runId, event);
    reply.status(202).send({ accepted: true, eventCount: receivedWaggleEvents.length });
  });

  app.patch("/runs/:runId/status", async (request) => {
    const { runId } = request.params as { runId: string };
    const event = {
      runId,
      type: "run.status.updated",
      payload: request.body,
      receivedAt: nowIso(),
    };
    receivedWaggleEvents.push(event);
    persistWaggleEvent(productStore, runId, event);
    return { accepted: true, runId };
  });
}

export function listReceivedWaggleEvents(): Array<Record<string, unknown>> {
  return [...receivedWaggleEvents];
}

function persistWaggleEvent(productStore: HoneydoProductStore, runId: string, event: Record<string, unknown>): void {
  const run = findAgentRun(productStore, runId);
  if (!run) return;
  const eventType = typeof event.type === "string" ? event.type : typeof event.eventType === "string" ? event.eventType : "waggle.event";
  const eventId = createTimestampedId("agent_run_event");
  productStore.agentRunEvents.set(eventId, {
    id: eventId,
    workspaceId: run.workspaceId,
    agentRunId: run.id,
    eventType,
    payload: event,
    createdAt: nowIso(),
  });
  projectWaggleEventToProductState(productStore, run, eventType, event);
  const status = statusFromEvent(eventType, event.payload);
  if (status) productStore.agentRuns.set(run.id, { ...run, status, completedAt: status === "completed" || status === "failed" || status === "cancelled" ? nowIso() : run.completedAt, error: getError(event.payload) ?? run.error });
}

function isDuplicateEvent(productStore: HoneydoProductStore, runId: string, event: Record<string, unknown>): boolean {
  const idempotencyKey = readString(event, "idempotencyKey");
  const eventId = readString(event, "eventId") ?? readString(event, "id");
  if (!idempotencyKey && !eventId) return false;
  const run = findAgentRun(productStore, runId);
  if (!run) return false;
  return Array.from(productStore.agentRunEvents.values()).some((record) => record.agentRunId === run.id && ((idempotencyKey !== undefined && readString(record.payload, "idempotencyKey") === idempotencyKey) || (eventId !== undefined && (readString(record.payload, "eventId") === eventId || readString(record.payload, "id") === eventId))));
}

function projectWaggleEventToProductState(productStore: HoneydoProductStore, run: NonNullable<ReturnType<typeof findAgentRun>>, eventType: string, event: Record<string, unknown>): void {
  const payload = unwrapPayload(event);
  if (eventType === "message.completed") {
    const content = readString(payload, "content") ?? readString(payload, "message") ?? readString(payload, "text");
    if (content) appendChatMessage(productStore, { sessionId: run.sessionId, role: "agent", content, messageType: "text", payload: { waggleRunId: run.waggleRunId ?? run.id, eventType }, agentRunId: run.id });
    return;
  }

  if (eventType === "artifact.created") {
    const title = readString(payload, "title") ?? "Agent draft";
    const content = readString(payload, "content") ?? readString(payload, "markdown") ?? readString(payload, "summary") ?? "Agent 生成了一个草稿。";
    appendChatMessage(productStore, { sessionId: run.sessionId, role: "agent", content: `已生成草稿：${title}`, messageType: "doc_preview", payload: { title, content, artifact: payload, waggleRunId: run.waggleRunId ?? run.id }, agentRunId: run.id });
    return;
  }

  if (eventType === "business_effect.proposed" || eventType === "confirmation.requested" || eventType === "confirmation.required") {
    const actionPlan = createActionPlanFromBusinessProposal(productStore, run, payload);
    const summary = readString(payload, "summary") ?? readString(payload, "title") ?? "Agent 生成了需要确认的建议。";
    const cards = actionPlan
      ? [{ type: "action_plan", payload: actionPlan }, { type: "confirmation_required", payload: { actionPlanId: actionPlan.id, proposalId: readString(payload, "proposalId") ?? readString(payload, "id"), exposeToolNameToUser: false } }]
      : [{ type: "confirmation_required", payload: { proposal: payload, exposeToolNameToUser: false } }];
    appendChatMessage(productStore, { sessionId: run.sessionId, role: "agent", content: `${summary} 确认前不会写入 Honeydo 业务库。`, messageType: "confirmation", payload: { cards, actionPlanId: actionPlan?.id, proposal: payload, waggleRunId: run.waggleRunId ?? run.id }, agentRunId: run.id });
    return;
  }

  if (eventType === "evidence.ready") {
    const summary = readString(payload, "summary") ?? "Waggle evidence bundle is ready.";
    appendChatMessage(productStore, { sessionId: run.sessionId, role: "agent", content: summary, messageType: "text", payload: { evidence: payload, waggleRunId: run.waggleRunId ?? run.id, redacted: true }, agentRunId: run.id });
  }
}

function createActionPlanFromBusinessProposal(productStore: HoneydoProductStore, run: NonNullable<ReturnType<typeof findAgentRun>>, payload: Record<string, unknown>) {
  const actions = extractAgentActions(payload);
  if (actions.length === 0) return undefined;
  const existingProposalId = readString(payload, "proposalId") ?? readString(payload, "id");
  if (existingProposalId) {
    const existing = Array.from(productStore.actionPlans.values()).find((plan) => plan.agentRunId === run.id && plan.actions.some((action) => action.payload?.proposalId === existingProposalId));
    if (existing) return existing;
  }
  return createActionPlan(productStore, {
    workspaceId: run.workspaceId,
    sessionId: run.sessionId,
    agentRunId: run.id,
    userMessageId: readString(run.input, "userMessageId"),
    userMessage: readString(run.input, "message") ?? readString(payload, "userMessage") ?? "Waggle Agent proposal",
    understanding: readString(payload, "understanding") ?? "Waggle Agent 提出了需要产品确认的业务效果。",
    summary: readString(payload, "summary") ?? readString(payload, "title") ?? "确认 Agent 建议后执行。",
    riskLevel: normalizeRiskLevel(readString(payload, "riskLevel")),
    actions,
  });
}

function authorizeWaggleCallbackRequest(request: FastifyRequest, reply: FastifyReply): boolean {
  const expectedToken = process.env.HONEYDO_WAGGLE_CALLBACK_TOKEN ?? process.env.WAGGLE_CALLBACK_TOKEN;
  if (!expectedToken) {
    if (process.env.NODE_ENV === "production") {
      reply.status(503).send(apiError("WAGGLE_CALLBACK_TOKEN_REQUIRED", "HONEYDO_WAGGLE_CALLBACK_TOKEN must be configured in production"));
      return false;
    }
    return true;
  }
  const authorizationHeader = request.headers.authorization;
  const authorization = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader ?? "";
  const bearerToken = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
  const callbackTokenHeader = request.headers["x-waggle-callback-token"];
  const callbackToken = Array.isArray(callbackTokenHeader) ? callbackTokenHeader[0] : callbackTokenHeader ?? "";
  if (bearerToken !== expectedToken && callbackToken !== expectedToken) {
    reply.status(401).send(apiError("UNAUTHORIZED", "Invalid Waggle callback token"));
    return false;
  }
  return true;
}

function extractAgentActions(payload: Record<string, unknown>): AgentAction[] {
  const rawActions = Array.isArray(payload.actions) ? payload.actions : Array.isArray(payload.effects) ? payload.effects : [];
  const proposalId = readString(payload, "proposalId") ?? readString(payload, "id");
  const waggleMetadata = extractWaggleProposalMetadata(payload);
  return rawActions.flatMap((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
    const item = raw as Record<string, unknown>;
    const type = normalizeActionType(readString(item, "type"));
    if (!type) return [];
    const nestedPayload = item.payload && typeof item.payload === "object" && !Array.isArray(item.payload) ? item.payload as Record<string, unknown> : {};
    return [{
      type,
      targetId: readString(item, "targetId"),
      previewText: readString(item, "previewText") ?? readString(item, "summary") ?? `${type} #${index + 1}`,
      payload: { ...nestedPayload, ...waggleMetadata, proposalId, source: "waggle_callback" },
    } satisfies AgentAction];
  });
}

function extractWaggleProposalMetadata(payload: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries({
    confirmationId: readString(payload, "confirmationId"),
    projectId: readString(payload, "projectId"),
    waggleRunId: readString(payload, "runId") ?? readString(payload, "waggleRunId"),
    actorRef: readString(payload, "actorRef"),
    agentPackageId: readString(payload, "agentPackageId"),
  }).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim().length > 0));
}

function normalizeActionType(value: string | undefined): AgentActionType | undefined {
  const allowed: AgentActionType[] = ["create_todo", "update_todo", "complete_todo", "archive_todo", "delete_todo", "merge_todos", "link_doc", "unlink_doc", "create_doc", "update_doc"];
  return value && (allowed as string[]).includes(value) ? value as AgentActionType : undefined;
}

function normalizeRiskLevel(value: string | undefined): AgentRiskLevel {
  return value === "low" || value === "medium" || value === "high" ? value : "medium";
}

function unwrapPayload(event: Record<string, unknown>): Record<string, unknown> {
  const payload = event.payload;
  return payload && typeof payload === "object" && !Array.isArray(payload) ? payload as Record<string, unknown> : event;
}

function readString(value: Record<string, unknown> | undefined, key: string): string | undefined {
  const candidate = value?.[key];
  return typeof candidate === "string" && candidate.trim() ? candidate : undefined;
}

function redactWaggleCallbackPayload(value: unknown): Record<string, unknown> {
  const redacted = redactValue(value);
  return redacted && typeof redacted === "object" && !Array.isArray(redacted) ? redacted as Record<string, unknown> : {};
}

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redactValue(item));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, shouldRedactKey(key) ? "[REDACTED]" : redactValue(entry)]));
}

function shouldRedactKey(key: string): boolean {
  const normalized = key.toLowerCase();
  if (normalized.includes("fingerprint") || normalized === "credentialsource") return false;
  return /apikey|authorization|credential|secret|token|modelrequest|inline_api_key/.test(normalized);
}

function findAgentRun(productStore: HoneydoProductStore, runId: string) {
  return Array.from(productStore.agentRuns.values()).find((run) => run.id === runId || run.waggleRunId === runId);
}

function statusFromEvent(eventType: string, payload: unknown): "running" | "completed" | "failed" | "cancelled" | undefined {
  if (eventType === "run.started") return "running";
  if (eventType === "run.succeeded" || eventType === "run.completed") return "completed";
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
