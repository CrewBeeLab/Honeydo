import type { FastifyInstance } from "fastify";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { createHoneydoWaggleHarness } from "../../agent-harness";
import { getWorkspaceId } from "../../shared/request-context";
import { createChatSession, ensureChatSession, listChatSessionMessages } from "../chat/chat-session-store";
import { buildAgentSessionReplayState } from "./session-replay";
import { getAgentReadableTaxonomy } from "../../internal-agent-tools/honeydo-agent-tools";
import { respondToAgentSessionMessage } from "./agent-message-workflow";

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
    return respondToAgentSessionMessage(app, productStore, agentHarness, sessionId, request, reply);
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
