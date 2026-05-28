import type { FastifyInstance } from "fastify";
import type { CreateActionPlanInput } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { apiError } from "../shared/errors";
import { getWorkspaceId } from "../shared/request-context";
import { authorizeAgentToolRequest } from "./tool-request-guard";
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
} from "./planbee-agent-tools";

export function registerInternalAgentToolsRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.addHook("preHandler", async (request, reply) => {
    if (!authorizeAgentToolRequest(request, reply)) {
      return reply;
    }
  });

  app.post("/todos.search", async (request) => {
    return searchTodosForAgent(productStore, request.body as { query?: string; limit?: number });
  });

  app.post("/todos.get", async (request, reply) => {
    const todo = getTodoForAgent(productStore, request.body as { todoId?: string });
    if (!todo || todo.deletedAt) {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    return todo;
  });

  app.post("/settings.get_taxonomy", async (request) => {
    return getAgentReadableTaxonomy(productStore, getWorkspaceId(request));
  });

  app.post("/todos.build_candidate", async (request) => {
    return buildTodoCandidatesFromText(request.body as { sourceRawText?: string });
  });

  app.post("/dedupe.check", async (request) => {
    return await checkTodoDuplicatesForAgent(productStore, { ...(request.body as { candidate?: { title?: string; description?: string; sourceRawText?: string; dueAt?: string; priority?: string; type?: string; links?: Array<{ title?: string; url?: string }> } }), workspaceId: getWorkspaceId(request) });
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
    return proposeTodoLinksForDocument(productStore, request.body as { title?: string; content?: string; limit?: number });
  });
}
