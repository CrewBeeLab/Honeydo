import type { FastifyInstance } from "fastify";
import type { CreateActionPlanInput } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/in-memory-product-store";
import { requireAgentToolAuth } from "./auth";
import { assertPlanBeeAgent, getAgentToolContext } from "./tool-context";
import { claimIdempotencyKey } from "../shared/idempotency";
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
} from "./tool-implementations";

export function registerInternalAgentToolsRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.addHook("preHandler", async (request, reply) => {
    if (!requireAgentToolAuth(request, reply)) {
      return reply;
    }
    try {
      const context = getAgentToolContext(request);
      assertPlanBeeAgent(context);
      if (!claimIdempotencyKey(context.idempotencyKey)) {
        reply.status(409).send({ error: { code: "IDEMPOTENCY_CONFLICT", message: "Duplicate idempotency key" } });
        return reply;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tool context rejected";
      reply.status(403).send({ error: { code: "TOOL_CALL_DENIED", message } });
      return reply;
    }
  });

  app.post("/todos.search", async (request) => {
    return searchTodosForAgent(productStore, request.body as { query?: string; limit?: number });
  });

  app.post("/todos.get", async (request, reply) => {
    const todo = getTodoForAgent(productStore, request.body as { todoId?: string });
    if (!todo || todo.deletedAt) {
      reply.status(404).send({ error: { code: "TODO_NOT_FOUND", message: "Todo not found" } });
      return;
    }
    return todo;
  });

  app.post("/settings.get_taxonomy", async () => {
    return getAgentReadableTaxonomy();
  });

  app.post("/todos.build_candidate", async (request) => {
    return buildTodoCandidatesFromText(request.body as { sourceRawText?: string });
  });

  app.post("/dedupe.check", async (request) => {
    return checkTodoDuplicatesForAgent(productStore, request.body as { candidate?: { title?: string } });
  });

  app.post("/action_plans.create", async (request, reply) => {
    const plan = createPendingActionPlanForAgent(productStore, request.body as CreateActionPlanInput);
    reply.status(201).send(plan);
  });

  app.post("/docs.draft_from_chat", async (request) => {
    return draftDocumentFromAgentChat(request.body as { title?: string });
  });

  app.post("/docs.draft_decision_note", async (request) => {
    return draftDecisionNoteFromCouncil(request.body as { title?: string });
  });

  app.post("/docs.propose_link_todos", async () => {
    return proposeTodoLinksForDocument();
  });
}
