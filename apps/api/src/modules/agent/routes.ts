import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { getWorkspaceId } from "../../shared/request-context";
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
  const body = request.body as { message?: string };
  const workspaceId = getWorkspaceId(request);
  const sourceRawText = body.message?.trim() || "未命名待办";
  ensureChatSession(productStore, { workspaceId, id: sessionId, mode: "todo-agent", title: "PlanBee Agent Chat", idPrefix: "session" });
  appendChatMessage(productStore, { sessionId, role: "user", content: sourceRawText, messageType: "text" });
  const readOnlyQuery = createReadOnlyTodoQueryResponse(productStore, workspaceId, sourceRawText);
  if (readOnlyQuery) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: readOnlyQuery.reply, messageType: "text", payload: { todos: readOnlyQuery.todos } });
    reply.send({
      sessionId,
      reply: readOnlyQuery.reply,
      cards: [{ type: "todo_query_result", payload: { todos: readOnlyQuery.todos } }],
    });
    return;
  }

  const docPreview = createDocPreviewResponse(productStore, sessionId, sourceRawText);
  if (docPreview) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: docPreview.reply, messageType: "doc_preview", payload: docPreview.cards[0]?.payload as Record<string, unknown> | undefined });
    reply.send(docPreview);
    return;
  }

  const todoWriteResponse = createTodoWriteActionPlanResponse(productStore, workspaceId, sessionId, sourceRawText);
  if (todoWriteResponse) {
    appendChatMessage(productStore, { sessionId, role: "agent", content: todoWriteResponse.reply, messageType: "confirmation", payload: { cards: todoWriteResponse.cards, actionPlanId: todoWriteResponse.actionPlanId } });
    reply.send(todoWriteResponse);
    return;
  }

  const candidatePlan = await createTodoCandidateActionPlanResponse(productStore, workspaceId, sessionId, sourceRawText);
  appendChatMessage(productStore, { sessionId, role: "agent", content: candidatePlan.response.reply, messageType: "candidate", payload: candidatePlan.chatPayload });
  reply.send(candidatePlan.response);
}
