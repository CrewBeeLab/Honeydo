import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { ChatMessage } from "@planbee/shared";
import type { AgentRunRecord, PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { getWorkspaceId } from "../../shared/request-context";
import { nowIso } from "../../shared/time";
import { appendChatMessage, createChatSession, ensureChatSession, listChatSessionMessages } from "../chat/chat-session-store";
import { createDocPreviewResponse } from "./doc-preview-response";
import { buildAgentSessionReplayState } from "./session-replay";
import { createTodoCandidateActionPlanResponse } from "./todo-candidate-action-plan";
import { extractTodoCandidatesFromMessage } from "./todo-candidate-extraction";
import { createReadOnlyTodoQueryResponse } from "./todo-query-response";
import { createTodoWriteActionPlanResponse } from "./todo-write-action-plan";

export { extractTodoCandidatesFromMessage } from "./todo-candidate-extraction";
export { createReadOnlyTodoQueryResponse, isReadOnlyTodoQuery } from "./todo-query-response";

export function registerAgentRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/sessions", async (request) => {
    const workspaceId = getWorkspaceId(request);
    return { items: Array.from(productStore.chatSessions.values()).filter((session) => session.workspaceId === workspaceId && session.mode === "todo-agent") };
  });

  app.post("/sessions", async (request, reply) => {
    const session = createChatSession(productStore, { workspaceId: getWorkspaceId(request), mode: "todo-agent", title: "PlanBee Agent Chat", idPrefix: "session" });
    reply.status(201).send(session);
  });

  app.get("/sessions/:sessionId", async (request) => {
    const { sessionId } = request.params as { sessionId: string };
    const session = ensureChatSession(productStore, { workspaceId: getWorkspaceId(request), id: sessionId, mode: "todo-agent", title: "PlanBee Agent Chat", idPrefix: "session" });
    const messages = listChatSessionMessages(productStore, sessionId);
    return { ...session, messages, ...buildAgentSessionReplayState(productStore, sessionId, messages) };
  });

  app.post("/sessions/:sessionId/messages", async (request, reply) => {
    const { sessionId } = request.params as { sessionId: string };
    return createPendingTodoPlanFromAgentMessage(productStore, sessionId, request, reply);
  });

  app.get("/sessions/:sessionId/events", async (_request, reply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    reply.raw.write("event: ready\ndata: {}\n\n");
    reply.raw.end();
    return reply;
  });
}

async function createPendingTodoPlanFromAgentMessage(productStore: PlanBeeProductStore, sessionId: string, request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = request.body as { message?: string; confirmedUnderstanding?: boolean };
  const workspaceId = getWorkspaceId(request);
  const sourceRawText = body.message?.trim() || "未命名待办";
  ensureChatSession(productStore, { workspaceId, id: sessionId, mode: "todo-agent", title: "PlanBee Agent Chat", idPrefix: "session" });
  const userMessage = appendUserMessageUnlessAlreadyPending(productStore, sessionId, sourceRawText, Boolean(body.confirmedUnderstanding));
  const agentRun = createScaffoldAgentRun(productStore, request, workspaceId, sessionId, sourceRawText, userMessage.id);
  const readOnlyQuery = createReadOnlyTodoQueryResponse(productStore, workspaceId, sourceRawText);
  if (readOnlyQuery) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: readOnlyQuery.reply, messageType: "text", payload: { todos: readOnlyQuery.todos }, agentRunId: agentRun.id });
    completeScaffoldAgentRun(productStore, agentRun.id);
    reply.send({
      sessionId,
      agentRunId: agentRun.id,
      reply: readOnlyQuery.reply,
      cards: [{ type: "todo_query_result", payload: { todos: readOnlyQuery.todos } }],
    });
    return;
  }

  const docPreview = createDocPreviewResponse(productStore, sessionId, sourceRawText);
  if (docPreview) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: docPreview.reply, messageType: "doc_preview", payload: docPreview.cards[0]?.payload as Record<string, unknown> | undefined, agentRunId: agentRun.id });
    completeScaffoldAgentRun(productStore, agentRun.id);
    reply.send({ ...docPreview, agentRunId: agentRun.id });
    return;
  }

  if (!body.confirmedUnderstanding) {
    const understanding = buildPreflightUnderstanding(sourceRawText);
    appendChatMessage(productStore, { sessionId, role: "agent", content: understanding.reply, messageType: "understanding", payload: { sourceRawText, databaseImpact: true, nextAction: understanding.nextAction }, agentRunId: agentRun.id });
    completeScaffoldAgentRun(productStore, agentRun.id);
    reply.send({
      sessionId,
      agentRunId: agentRun.id,
      reply: understanding.reply,
      cards: [{ type: "understanding_prompt", payload: { text: understanding.reply, sourceRawText, databaseImpact: true, nextAction: understanding.nextAction } }],
    });
    return;
  }

  const todoWriteResponse = createTodoWriteActionPlanResponse(productStore, workspaceId, sessionId, sourceRawText, agentRun.id, userMessage.id);
  if (todoWriteResponse) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: todoWriteResponse.reply, messageType: "confirmation", payload: { cards: todoWriteResponse.cards, actionPlanId: todoWriteResponse.actionPlanId }, agentRunId: agentRun.id });
    completeScaffoldAgentRun(productStore, agentRun.id);
    reply.send({ ...todoWriteResponse, agentRunId: agentRun.id });
    return;
  }

  const candidatePlan = await createTodoCandidateActionPlanResponse(productStore, workspaceId, sessionId, sourceRawText, agentRun.id, userMessage.id);
  appendChatMessage(productStore, { sessionId, role: "agent", content: candidatePlan.response.reply, messageType: "candidate", payload: candidatePlan.chatPayload, agentRunId: agentRun.id });
  completeScaffoldAgentRun(productStore, agentRun.id);
  reply.send({ ...candidatePlan.response, agentRunId: agentRun.id });
}

function appendUserMessageUnlessAlreadyPending(productStore: PlanBeeProductStore, sessionId: string, sourceRawText: string, confirmedUnderstanding: boolean): ChatMessage {
  if (confirmedUnderstanding) {
    const messages = listChatSessionMessages(productStore, sessionId);
    const lastUserMessage = [...messages].reverse().find((message) => message.role === "user");
    if (lastUserMessage?.content === sourceRawText) return lastUserMessage;
  }
  return appendChatMessage(productStore, { sessionId, role: "user", content: sourceRawText, messageType: "text" });
}

function createScaffoldAgentRun(productStore: PlanBeeProductStore, request: FastifyRequest, workspaceId: string, sessionId: string, sourceRawText: string, userMessageId: string): AgentRunRecord {
  const now = nowIso();
  const run: AgentRunRecord = {
    id: createTimestampedId("agent_run"),
    workspaceId,
    sessionId,
    agentId: "planbee-agent",
    mode: "todo_manager",
    status: "running",
    actorUserId: getActorUserId(request),
    input: { message: sourceRawText, userMessageId, devStub: true },
    context: { route: request.url, implementation: "api-scaffold" },
    startedAt: now,
    createdAt: now,
  };
  productStore.agentRuns.set(run.id, run);
  return run;
}

function completeScaffoldAgentRun(productStore: PlanBeeProductStore, agentRunId: string): void {
  const run = productStore.agentRuns.get(agentRunId);
  if (!run) return;
  productStore.agentRuns.set(agentRunId, { ...run, status: "completed", completedAt: nowIso() });
}

function getActorUserId(request: FastifyRequest): string {
  const header = request.headers["x-actor-user-id"];
  const value = Array.isArray(header) ? header[0] : header;
  return typeof value === "string" && value.trim() ? value.trim() : "local-user";
}

function buildPreflightUnderstanding(sourceRawText: string): { reply: string; nextAction: string } {
  const isLikelyModification = /删除|delete|移除|归档|archive|标记.*完成|设为.*完成|完成这个|完成这条|mark.*done|complete|改成|修改|更新|设为|改到|调整/.test(sourceRawText.toLowerCase());
  const nextAction = isLikelyModification ? "定位目标 Todo，生成待确认的修改/完成/归档计划。" : "提取候选 Todo，执行查重，并生成待确认的创建计划。";
  return {
    nextAction,
    reply: `我理解你想让 PlanBeeAgent 处理这段输入：${sourceRawText.slice(0, 120)}。这可能影响 Todo 数据库。我会先${nextAction}确认前不会写入数据库。`,
  };
}
