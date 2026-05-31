import type { FastifyInstance } from "fastify";
import type { MarkdownDocument, MarkdownDocumentSourceType } from "@honeydo/shared";
import { appendAuditEvent } from "../../domain/audit.service";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { linkDocToTodo, syncTodoDocLinks, unlinkDocFromTodo } from "../../domain/doc-link.service";
import { apiError } from "../../shared/errors";
import { createDocId } from "../../shared/ids";
import { getWorkspaceId } from "../../shared/request-context";
import { nowIso } from "../../shared/time";

export function registerDocsRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.get("/", async (request) => {
    const query = request.query as { search?: string; limit?: string; cursor?: string; sort?: string; order?: string };
    const workspaceId = getWorkspaceId(request);
    const search = String(query.search ?? "").trim().toLowerCase();
    const docs = Array.from(productStore.docs.values()).filter((doc) => {
      const haystack = [doc.title, doc.content, doc.sourceType, ...(doc.tags ?? [])].join("\n").toLowerCase();
      return !doc.deletedAt && doc.workspaceId === workspaceId && (!search || haystack.includes(search));
    });
    const sorted = sortDocs(docs, query.sort, query.order);
    const page = paginate(sorted, query.limit, query.cursor);
    return { items: page.items, total: docs.length, nextCursor: page.nextCursor };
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
    appendAuditEvent(productStore, { workspaceId, eventType: "doc_created", targetType: "doc", targetId: doc.id, payload: { after: doc } });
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
    appendAuditEvent(productStore, { workspaceId, eventType: "doc_updated", targetType: "doc", targetId: updated.id, payload: { before: doc, after: updated } });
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
    appendAuditEvent(productStore, { workspaceId, eventType: "doc_archived", targetType: "doc", targetId: archived.id, payload: { before: doc, after: archived } });
    return archived;
  });

  app.post("/from-chat/draft", async (request) => {
    const body = request.body as { title?: string; content?: string; summary?: string; sourceType?: MarkdownDocumentSourceType };
    const title = body.title ?? "Honeydo Chat Summary";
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
    const title = body.title?.trim() || "Honeydo Chat Summary";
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
    appendAuditEvent(productStore, { workspaceId, eventType: "doc_created_from_chat", targetType: "doc", targetId: doc.id, payload: { after: doc } });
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
    const result = linkDocToTodo(productStore, workspaceId, doc.id, todo.id);
    if (result.status === "doc_not_found") {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    if (result.status === "todo_not_found") {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    appendAuditEvent(productStore, { workspaceId, eventType: "doc_todo_linked", targetType: "doc", targetId: result.doc.id, payload: { todoId } });
    return result.doc;
  });

  app.delete("/:docId/link-todo/:todoId", async (request, reply) => {
    const { docId, todoId } = request.params as { docId: string; todoId: string };
    const workspaceId = getWorkspaceId(request);
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    const result = unlinkDocFromTodo(productStore, workspaceId, doc.id, todoId);
    if (result.status === "doc_not_found") {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    if (result.status === "todo_not_found") {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    appendAuditEvent(productStore, { workspaceId, eventType: "doc_todo_unlinked", targetType: "doc", targetId: result.doc.id, payload: { todoId } });
    return result.doc;
  });
}

function sortDocs(docs: MarkdownDocument[], sort: string | undefined, order: string | undefined): MarkdownDocument[] {
  const direction = order === "asc" ? 1 : -1;
  const field = sort === "createdAt" || sort === "updatedAt" || sort === "title" ? sort : "updatedAt";
  return [...docs].sort((left, right) => {
    if (field === "title") return direction * left.title.localeCompare(right.title);
    return direction * (new Date(left[field]).getTime() - new Date(right[field]).getTime());
  });
}

function paginate<T extends { id: string }>(items: T[], limitValue: string | undefined, cursor: string | undefined): { items: T[]; nextCursor?: string } {
  const parsedLimit = Number(limitValue);
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(Math.floor(parsedLimit), 100) : items.length;
  const startIndex = cursor ? Math.max(items.findIndex((item) => item.id === cursor) + 1, 0) : 0;
  const pageItems = items.slice(startIndex, startIndex + limit);
  const nextItem = items[startIndex + limit];
  return { items: pageItems, nextCursor: nextItem?.id };
}
