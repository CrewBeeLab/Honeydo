import type { FastifyInstance, FastifyRequest } from "fastify";
import type { CreateActionPlanInput } from "@honeydo/shared";
import type { HoneydoProductStore } from "../product-store/product-store";
import { appendAuditEvent } from "../domain/audit.service";
import { apiError } from "../shared/errors";
import { createTimestampedId } from "../shared/ids";
import { markIdempotencyKeyCompleted, markIdempotencyKeyFailed } from "../shared/idempotency";
import { nowIso } from "../shared/time";
import { authorizeAgentToolRequest } from "./tool-request-guard";
import { getAgentToolContext, type AgentToolContext } from "./tool-context";
import {
  buildTodoCandidatesFromText,
  checkTodoDuplicatesForAgent,
  createPendingActionPlanForAgent,
  draftDecisionNoteFromCouncil,
  draftDocumentFromAgentChat,
  getAgentReadableTaxonomy,
  getTodoForAgent,
  proposeTodoLinksForDocument,
  searchTodosForAgent,
} from "./honeydo-agent-tools";

interface ToolRequestState {
  context: AgentToolContext;
  toolName: string;
  toolCallId: string;
}

const toolRequestStates = new WeakMap<FastifyRequest, ToolRequestState>();

export function registerInternalAgentToolsRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.addHook("preHandler", async (request, reply) => {
    if (!authorizeAgentToolRequest(productStore, request, reply)) {
      return reply;
    }
    const context = getAgentToolContext(request);
    const toolName = getToolName(request);
    const toolCallId = getToolCallId(request) ?? createTimestampedId("tool_call");
    toolRequestStates.set(request, { context, toolName, toolCallId });
    appendAuditEvent(productStore, { workspaceId: context.workspaceId, actorType: "agent", eventType: "agent_tool.call.started", targetType: "agent_tool", targetId: toolName, payload: { agentPackageId: context.agentPackageId, agentRunId: context.agentRunId, toolCallId, idempotencyKey: context.idempotencyKey, runPermissionBoundaryId: context.runPermissionBoundaryId } });
    recordStartedToolCall(productStore, context, toolName, toolCallId, request.body);
  });

  app.addHook("onResponse", async (request, reply) => {
    const state = toolRequestStates.get(request);
    if (!state) return;
    const succeeded = reply.statusCode < 400;
    const response = { statusCode: reply.statusCode, toolName: state.toolName };
    if (succeeded) markIdempotencyKeyCompleted(productStore, state.context.idempotencyKey, response);
    else markIdempotencyKeyFailed(productStore, state.context.idempotencyKey, response);
    appendAuditEvent(productStore, { workspaceId: state.context.workspaceId, actorType: "agent", eventType: succeeded ? "agent_tool.call.completed" : "agent_tool.call.failed", targetType: "agent_tool", targetId: state.toolName, payload: { agentPackageId: state.context.agentPackageId, agentRunId: state.context.agentRunId, toolCallId: state.toolCallId, idempotencyKey: state.context.idempotencyKey, runPermissionBoundaryId: state.context.runPermissionBoundaryId, statusCode: reply.statusCode } });
    updateFinishedToolCall(productStore, state, succeeded, reply.statusCode);
    await productStore.flush?.();
  });

  app.post("/todos.search", async (request) => {
    const context = getAgentToolContext(request);
    return searchTodosForAgent(productStore, { ...(request.body as { query?: string; limit?: number }), workspaceId: context.workspaceId });
  });

  app.post("/todos.get", async (request, reply) => {
    const context = getAgentToolContext(request);
    const todo = getTodoForAgent(productStore, { ...(request.body as { todoId?: string }), workspaceId: context.workspaceId });
    if (!todo || todo.deletedAt) {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    return todo;
  });

  app.post("/settings.get_taxonomy", async (request) => {
    return getAgentReadableTaxonomy(productStore, getAgentToolContext(request).workspaceId);
  });

  app.post("/todos.build_candidate", async (request) => {
    return buildTodoCandidatesFromText(request.body as { sourceRawText?: string });
  });

  app.post("/dedupe.check", async (request) => {
    return await checkTodoDuplicatesForAgent(productStore, { ...(request.body as { candidate?: { title?: string; description?: string; sourceRawText?: string; dueAt?: string; priority?: string; type?: string; links?: Array<{ title?: string; url?: string }> } }), workspaceId: getAgentToolContext(request).workspaceId });
  });

  app.post("/action_plans.create", async (request, reply) => {
    const plan = createPendingActionPlanForAgent(productStore, request.body as CreateActionPlanInput);
    reply.status(201).send(plan);
  });

  app.post("/docs.draft_from_chat", async (request) => {
    return draftDocumentFromAgentChat(request.body as { title?: string; transcript?: string; summary?: string });
  });

  app.post("/docs.draft_decision_note", async (request) => {
    return draftDecisionNoteFromCouncil(request.body as { title?: string; question?: string; transcript?: string; conclusion?: string });
  });

  app.post("/docs.propose_link_todos", async (request) => {
    return proposeTodoLinksForDocument(productStore, { ...(request.body as { title?: string; content?: string; limit?: number }), workspaceId: getAgentToolContext(request).workspaceId });
  });
}

function getToolCallId(request: FastifyRequest): string | undefined {
  const header = request.headers["x-waggle-tool-call-id"];
  const value = Array.isArray(header) ? header[0] : header;
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function getToolName(request: FastifyRequest): string {
  const path = request.url.split("?")[0] ?? "";
  return path.split("/").filter(Boolean).at(-1) ?? "unknown";
}

function recordStartedToolCall(productStore: HoneydoProductStore, context: AgentToolContext, toolName: string, toolCallId: string, input: unknown): void {
  if (!context.agentRunId || !productStore.agentRuns.has(context.agentRunId)) return;
  productStore.agentToolCalls.set(toolCallId, {
    id: toolCallId,
    workspaceId: context.workspaceId,
    agentRunId: context.agentRunId,
    toolName,
    input: input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {},
    status: "started",
    idempotencyKey: context.idempotencyKey ?? `${context.agentRunId}:${toolCallId}`,
    startedAt: nowIso(),
    createdAt: nowIso(),
  });
}

function updateFinishedToolCall(productStore: HoneydoProductStore, state: ToolRequestState, succeeded: boolean, statusCode: number): void {
  const existing = productStore.agentToolCalls.get(state.toolCallId);
  if (!existing) return;
  productStore.agentToolCalls.set(state.toolCallId, { ...existing, status: succeeded ? "completed" : "failed", output: { statusCode }, completedAt: nowIso() });
}
