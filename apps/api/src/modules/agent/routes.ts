import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AgentActionPlan, ChatMessage, CreateActionPlanInput } from "@honeydo/shared";
import type { HoneydoProductStore } from "../../product-store/product-store";
import type { AgentHarnessPort } from "../../agent-harness";
import { createHoneydoWaggleHarness, HONEYDO_DEFAULT_AGENT_PACKAGE_REF } from "../../agent-harness";
import { getWorkspaceId } from "../../shared/request-context";
import { appendChatMessage, createChatSession, ensureChatSession, listChatSessionMessages } from "../chat/chat-session-store";
import { createDocPreviewResponse } from "./doc-preview-response";
import { buildAgentSessionReplayState } from "./session-replay";
import { createTodoCandidateActionPlanResponse } from "./todo-candidate-action-plan";
import { extractTodoCandidatesFromMessage } from "./todo-candidate-extraction";
import { createReadOnlyTodoQueryResponse } from "./todo-query-response";
import { createTodoWriteActionPlanResponse } from "./todo-write-action-plan";
import { getAgentReadableTaxonomy } from "../../internal-agent-tools/honeydo-agent-tools";

export { extractTodoCandidatesFromMessage } from "./todo-candidate-extraction";
export { createReadOnlyTodoQueryResponse, isReadOnlyTodoQuery } from "./todo-query-response";

export function registerAgentRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  const agentHarness = createHoneydoWaggleHarness(productStore);

  app.get("/sessions", async (request) => {
    const workspaceId = getWorkspaceId(request);
    return { items: Array.from(productStore.chatSessions.values()).filter((session) => session.workspaceId === workspaceId && session.mode === "todo-agent") };
  });

  app.post("/sessions", async (request, reply) => {
    const session = createChatSession(productStore, { workspaceId: getWorkspaceId(request), mode: "todo-agent", title: "Honeydo Agent Chat", idPrefix: "session" });
    reply.status(201).send(session);
  });

  app.post("/context", async (request) => {
    const workspaceId = getWorkspaceId(request);
    const body = request.body as { productSessionId?: string; currentRoute?: string; selectedResource?: unknown; visibleState?: unknown } | undefined;
    return {
      productId: "honeydo",
      workspaceId,
      productSessionId: body?.productSessionId,
      current_route: body?.currentRoute ?? "/agent",
      selected_resource: body?.selectedResource ?? null,
      visible_state: body?.visibleState ?? {},
      workspace_settings: getAgentReadableTaxonomy(productStore, workspaceId),
      data_boundary: {
        businessDatabaseOwner: "product_backend",
        waggleMayStoreBusinessObjects: false,
        waggleMayStoreTracePayloads: "redacted",
      },
    };
  });

  app.get("/sessions/:sessionId", async (request) => {
    const { sessionId } = request.params as { sessionId: string };
    const session = ensureChatSession(productStore, { workspaceId: getWorkspaceId(request), id: sessionId, mode: "todo-agent", title: "Honeydo Agent Chat", idPrefix: "session" });
    const messages = listChatSessionMessages(productStore, sessionId);
    return { ...session, messages, ...buildAgentSessionReplayState(productStore, sessionId, messages) };
  });

  app.post("/sessions/:sessionId/messages", async (request, reply) => {
    const { sessionId } = request.params as { sessionId: string };
    return createPendingTodoPlanFromAgentMessage(app, productStore, agentHarness, sessionId, request, reply);
  });

  app.get("/sessions/:sessionId/events", async (request, reply) => {
    const { sessionId } = request.params as { sessionId: string };
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    reply.raw.write("event: ready\ndata: {}\n\n");
    const runs = Array.from(productStore.agentRuns.values())
      .filter((run) => run.sessionId === sessionId)
      .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime());
    for (const run of runs) {
      for await (const event of agentHarness.streamRunEvents(run.id)) {
        reply.raw.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
      }
    }
    reply.raw.end();
    return reply;
  });
}

async function createPendingTodoPlanFromAgentMessage(app: FastifyInstance, productStore: HoneydoProductStore, agentHarness: AgentHarnessPort, sessionId: string, request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = request.body as { message?: string; confirmedUnderstanding?: boolean };
  const workspaceId = getWorkspaceId(request);
  const sourceRawText = body.message?.trim() || "未命名待办";
  ensureChatSession(productStore, { workspaceId, id: sessionId, mode: "todo-agent", title: "Honeydo Agent Chat", idPrefix: "session" });
  const userMessage = appendUserMessageUnlessAlreadyPending(productStore, sessionId, sourceRawText, Boolean(body.confirmedUnderstanding));
  const actorUserId = getActorUserId(request);
  await agentHarness.getOrCreateSession({ productId: "honeydo", productSessionId: sessionId, workspaceId, actorUserId, packageRef: HONEYDO_DEFAULT_AGENT_PACKAGE_REF, waggleSessionId: sessionId });
  const agentRun = await agentHarness.createRun({
    productId: "honeydo",
    productSessionId: sessionId,
    workspaceId,
    actorUserId,
    packageRef: HONEYDO_DEFAULT_AGENT_PACKAGE_REF,
    input: { type: "user_message", message: sourceRawText, userMessageId: userMessage.id },
    context: { route: request.url, implementation: "agent-harness-adapter" },
    idempotencyKey: `${sessionId}:${userMessage.id}`,
  });

  if (isWagglePrimaryMode()) {
    const remoteStartError = typeof agentRun.context?.remoteStartError === "string" ? agentRun.context.remoteStartError : undefined;
    if (remoteStartError || !agentRun.waggleRunId) {
      reply.status(502).send({
        sessionId,
        agentRunId: agentRun.id,
        error: "WAGGLE_RUN_START_FAILED",
        message: remoteStartError ?? "Honeydo is configured for Waggle primary mode, but no remote run was created.",
        cards: [{ type: "agent_status", payload: { status: "failed", source: "waggle", userVisible: "Agent 暂时无法启动；没有写入 Honeydo 业务库。" } }],
      });
      return;
    }

    const replyText = "Honeydo Agent 已接管这次请求，正在通过 Waggle 处理。需要写入 Todo/Docs 时会回到这里生成确认卡，确认前不会写入数据库。";
    appendChatMessage(productStore, { sessionId, role: "agent", content: replyText, messageType: "text", payload: { waggleRunId: agentRun.waggleRunId, mode: "waggle_primary", awaitingCallbacks: true }, agentRunId: agentRun.id });
    reply.send({
      sessionId,
      agentRunId: agentRun.id,
      waggleRunId: agentRun.waggleRunId,
      reply: replyText,
      cards: [{ type: "agent_status", payload: { status: agentRun.status, source: "waggle", awaitingCallbacks: true } }],
    });
    return;
  }

  const readOnlyQuery = createReadOnlyTodoQueryResponse(productStore, workspaceId, sourceRawText);
  if (readOnlyQuery) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: readOnlyQuery.reply, messageType: "text", payload: { todos: readOnlyQuery.todos }, agentRunId: agentRun.id });
    await agentHarness.completeRun({ agentRunId: agentRun.id });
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
    await agentHarness.completeRun({ agentRunId: agentRun.id });
    reply.send({ ...docPreview, agentRunId: agentRun.id });
    return;
  }

  if (!body.confirmedUnderstanding) {
    const understanding = buildPreflightUnderstanding(sourceRawText);
    appendChatMessage(productStore, { sessionId, role: "agent", content: understanding.reply, messageType: "understanding", payload: { sourceRawText, databaseImpact: true, nextAction: understanding.nextAction }, agentRunId: agentRun.id });
    await agentHarness.completeRun({ agentRunId: agentRun.id });
    reply.send({
      sessionId,
      agentRunId: agentRun.id,
      reply: understanding.reply,
      cards: [{ type: "understanding_prompt", payload: { text: understanding.reply, sourceRawText, databaseImpact: true, nextAction: understanding.nextAction } }],
    });
    return;
  }

  const createActionPlanThroughToolProxy = (input: CreateActionPlanInput) => createActionPlanViaInternalTool(app, agentRun.id, workspaceId, actorUserId, input);
  const todoWriteResponse = await createTodoWriteActionPlanResponse(productStore, workspaceId, sessionId, sourceRawText, agentRun.id, userMessage.id, createActionPlanThroughToolProxy);
  if (todoWriteResponse) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: todoWriteResponse.reply, messageType: "confirmation", payload: { cards: todoWriteResponse.cards, actionPlanId: todoWriteResponse.actionPlanId }, agentRunId: agentRun.id });
    await agentHarness.completeRun({ agentRunId: agentRun.id });
    reply.send({ ...todoWriteResponse, agentRunId: agentRun.id });
    return;
  }

  const candidatePlan = await createTodoCandidateActionPlanResponse(productStore, workspaceId, sessionId, sourceRawText, agentRun.id, userMessage.id, createActionPlanThroughToolProxy);
  appendChatMessage(productStore, { sessionId, role: "agent", content: candidatePlan.response.reply, messageType: "candidate", payload: candidatePlan.chatPayload, agentRunId: agentRun.id });
  await agentHarness.completeRun({ agentRunId: agentRun.id });
  reply.send({ ...candidatePlan.response, agentRunId: agentRun.id });
}

function isWagglePrimaryMode(): boolean {
  return process.env.HONEYDO_AGENT_RUN_MODE === "waggle_primary" || process.env.HONEYDO_WAGGLE_RUN_MODE === "primary";
}

function appendUserMessageUnlessAlreadyPending(productStore: HoneydoProductStore, sessionId: string, sourceRawText: string, confirmedUnderstanding: boolean): ChatMessage {
  if (confirmedUnderstanding) {
    const messages = listChatSessionMessages(productStore, sessionId);
    const lastUserMessage = [...messages].reverse().find((message) => message.role === "user");
    if (lastUserMessage?.content === sourceRawText) return lastUserMessage;
  }
  return appendChatMessage(productStore, { sessionId, role: "user", content: sourceRawText, messageType: "text" });
}

async function createActionPlanViaInternalTool(app: FastifyInstance, agentRunId: string, workspaceId: string, actorUserId: string, input: CreateActionPlanInput): Promise<AgentActionPlan> {
  const headers: Record<string, string> = {
    "x-waggle-agent-package-id": HONEYDO_DEFAULT_AGENT_PACKAGE_REF.id,
    "x-waggle-run-id": agentRunId,
    "x-waggle-session-id": input.sessionId ?? "",
    "x-waggle-tool-call-id": `${agentRunId}:action_plans.create`,
    "x-waggle-idempotency-key": `${agentRunId}:action_plans.create`,
    "x-waggle-workspace-id": workspaceId,
    "x-waggle-actor-user-id": actorUserId,
    "x-waggle-run-permission-boundary-id": `${agentRunId}:local-rpb`,
  };
  if (process.env.HONEYDO_AGENT_TOOL_TOKEN) headers.authorization = `Bearer ${process.env.HONEYDO_AGENT_TOOL_TOKEN}`;

  const response = await app.inject({
    method: "POST",
    url: "/internal/agent-tools/v1/action_plans.create",
    headers,
    payload: input,
  });

  if (response.statusCode >= 400) {
    throw new Error(`ActionPlan tool call failed: ${response.statusCode} ${response.body}`);
  }

  return response.json() as AgentActionPlan;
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
    reply: `我理解你想让 Honeydo Agent 处理这段输入：${sourceRawText.slice(0, 120)}。这可能影响 Todo 数据库。我会先${nextAction}确认前不会写入数据库。`,
  };
}
