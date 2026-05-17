import type { FastifyInstance } from "fastify";
import type { MarkdownDocument, MarkdownDocumentSourceType } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { createDocId } from "../../shared/ids";
import { getWorkspaceId } from "../../shared/request-context";
import { nowIso } from "../../shared/time";

export function registerDocsRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/", async (request) => {
    const workspaceId = getWorkspaceId(request);
    const docs = Array.from(productStore.docs.values()).filter((doc) => !doc.deletedAt && doc.workspaceId === workspaceId);
    return { items: docs, total: docs.length };
  });

  app.post("/", async (request, reply) => {
    const body = request.body as Partial<MarkdownDocument>;
    const workspaceId = getWorkspaceId(request);
    if (!body.title?.trim()) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "title is required"));
      return;
    }
    const now = nowIso();
    const doc: MarkdownDocument = {
      id: createDocId(),
      workspaceId,
      title: body.title.trim(),
      content: body.content ?? "",
      sourceType: (body.sourceType as MarkdownDocumentSourceType | undefined) ?? "manual",
      sourceSessionId: body.sourceSessionId,
      linkedTodoIds: body.linkedTodoIds ?? [],
      tags: body.tags ?? [],
      createdAt: now,
      updatedAt: now,
    };
    productStore.docs.set(doc.id, doc);
    syncTodoDocLinks(productStore, workspaceId, doc.id, doc.linkedTodoIds);
    reply.status(201).send(doc);
  });

  app.get("/:docId", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const workspaceId = getWorkspaceId(request);
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    return doc;
  });

  app.patch("/:docId", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const workspaceId = getWorkspaceId(request);
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    const body = request.body as Partial<MarkdownDocument>;
    const updated = { ...doc, ...body, id: doc.id, updatedAt: nowIso() };
    productStore.docs.set(doc.id, updated);
    if (body.linkedTodoIds) syncTodoDocLinks(productStore, workspaceId, doc.id, updated.linkedTodoIds);
    return updated;
  });

  app.delete("/:docId", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const workspaceId = getWorkspaceId(request);
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    const archived = { ...doc, deletedAt: nowIso(), updatedAt: nowIso() };
    productStore.docs.set(doc.id, archived);
    return archived;
  });

  app.post("/from-chat/draft", async (request) => {
    const body = request.body as { title?: string; content?: string; summary?: string; sourceType?: MarkdownDocumentSourceType };
    const title = body.title ?? "PlanBee Chat Summary";
    return {
      title,
      content: body.content ?? `# ${title}\n\n## 摘要\n\n${body.summary ?? "待补充聊天总结。"}\n`,
      sourceType: body.sourceType ?? "agent_chat",
    };
  });

  app.post("/from-chat", async (request, reply) => {
    const body = request.body as { title?: string; content?: string; sourceType?: MarkdownDocumentSourceType; sourceSessionId?: string; linkedTodoIds?: string[] };
    const workspaceId = getWorkspaceId(request);
    const now = nowIso();
    const title = body.title?.trim() || "PlanBee Chat Summary";
    const doc: MarkdownDocument = {
      id: createDocId(),
      workspaceId,
      title,
      content: body.content ?? `# ${title}\n\n## 摘要\n\n待补充聊天总结。\n`,
      sourceType: body.sourceType ?? "agent_chat",
      sourceSessionId: body.sourceSessionId,
      linkedTodoIds: body.linkedTodoIds ?? [],
      tags: [],
      createdAt: now,
      updatedAt: now,
    };
    productStore.docs.set(doc.id, doc);
    syncTodoDocLinks(productStore, workspaceId, doc.id, doc.linkedTodoIds);
    reply.status(201).send(doc);
  });

  app.post("/:docId/link-todo", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const workspaceId = getWorkspaceId(request);
    const doc = productStore.docs.get(docId);
    const todoId = (request.body as { todoId?: string }).todoId;
    if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    const todo = todoId ? productStore.todos.get(todoId) : undefined;
    if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    const linkedTodoIds = Array.from(new Set([...doc.linkedTodoIds, todoId]));
    const updated = { ...doc, linkedTodoIds, updatedAt: nowIso() };
    productStore.docs.set(doc.id, updated);

    productStore.todos.set(todo.id, { ...todo, linkedDocIds: Array.from(new Set([...todo.linkedDocIds, doc.id])), updatedAt: nowIso() });

    return updated;
  });

  app.delete("/:docId/link-todo/:todoId", async (request, reply) => {
    const { docId, todoId } = request.params as { docId: string; todoId: string };
    const workspaceId = getWorkspaceId(request);
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    const updated = {
      ...doc,
      linkedTodoIds: doc.linkedTodoIds.filter((id) => id !== todoId),
      updatedAt: nowIso(),
    };
    productStore.docs.set(doc.id, updated);

    const todo = productStore.todos.get(todoId);
    if (todo) {
      productStore.todos.set(todo.id, { ...todo, linkedDocIds: todo.linkedDocIds.filter((id) => id !== doc.id), updatedAt: nowIso() });
    }

    return updated;
  });
}

function syncTodoDocLinks(productStore: PlanBeeProductStore, workspaceId: string, docId: string, linkedTodoIds: string[]): void {
  const linked = new Set(linkedTodoIds);
  for (const todo of productStore.todos.values()) {
    if (todo.workspaceId !== workspaceId) continue;
    const hasDoc = todo.linkedDocIds.includes(docId);
    const shouldHaveDoc = linked.has(todo.id) && !todo.deletedAt;
    if (hasDoc === shouldHaveDoc) continue;
    productStore.todos.set(todo.id, {
      ...todo,
      linkedDocIds: shouldHaveDoc ? Array.from(new Set([...todo.linkedDocIds, docId])) : todo.linkedDocIds.filter((id) => id !== docId),
      updatedAt: nowIso(),
    });
  }
}
