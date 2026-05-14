import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import type { MarkdownDocument, MarkdownDocumentSourceType } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/in-memory-product-store";

export function registerDocsRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/", async () => {
    const docs = Array.from(productStore.docs.values()).filter((doc) => !doc.deletedAt);
    return { items: docs, total: docs.length };
  });

  app.post("/", async (request, reply) => {
    const body = request.body as Partial<MarkdownDocument>;
    if (!body.title?.trim()) {
      reply.status(400).send({ error: { code: "VALIDATION_ERROR", message: "title is required" } });
      return;
    }
    const now = new Date().toISOString();
    const doc: MarkdownDocument = {
      id: `doc_${randomUUID()}`,
      workspaceId: body.workspaceId ?? "default",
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
    reply.status(201).send(doc);
  });

  app.get("/:docId", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt) {
      reply.status(404).send({ error: { code: "DOC_NOT_FOUND", message: "Doc not found" } });
      return;
    }
    return doc;
  });

  app.patch("/:docId", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt) {
      reply.status(404).send({ error: { code: "DOC_NOT_FOUND", message: "Doc not found" } });
      return;
    }
    const body = request.body as Partial<MarkdownDocument>;
    const updated = { ...doc, ...body, id: doc.id, updatedAt: new Date().toISOString() };
    productStore.docs.set(doc.id, updated);
    return updated;
  });

  app.delete("/:docId", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt) {
      reply.status(404).send({ error: { code: "DOC_NOT_FOUND", message: "Doc not found" } });
      return;
    }
    const archived = { ...doc, deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    productStore.docs.set(doc.id, archived);
    return archived;
  });

  app.post("/from-chat/draft", async (request) => {
    const body = request.body as { title?: string; summary?: string };
    return {
      title: body.title ?? "PlanBee Chat Summary",
      content: `# ${body.title ?? "PlanBee Chat Summary"}\n\n## 摘要\n\n${body.summary ?? "待补充聊天总结。"}\n`,
      sourceType: "agent_chat",
    };
  });

  app.post("/from-chat", async (request, reply) => {
    const body = request.body as { title?: string; content?: string; sourceType?: MarkdownDocumentSourceType; sourceSessionId?: string; linkedTodoIds?: string[] };
    const now = new Date().toISOString();
    const title = body.title?.trim() || "PlanBee Chat Summary";
    const doc: MarkdownDocument = {
      id: `doc_${randomUUID()}`,
      workspaceId: "default",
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
    reply.status(201).send(doc);
  });

  app.post("/:docId/link-todo", async (request, reply) => {
    const { docId } = request.params as { docId: string };
    const doc = productStore.docs.get(docId);
    const todoId = (request.body as { todoId?: string }).todoId;
    if (!doc || doc.deletedAt) {
      reply.status(404).send({ error: { code: "DOC_NOT_FOUND", message: "Doc not found" } });
      return;
    }
    if (!todoId || !productStore.todos.has(todoId)) {
      reply.status(404).send({ error: { code: "TODO_NOT_FOUND", message: "Todo not found" } });
      return;
    }
    const linkedTodoIds = Array.from(new Set([...doc.linkedTodoIds, todoId]));
    const updated = { ...doc, linkedTodoIds, updatedAt: new Date().toISOString() };
    productStore.docs.set(doc.id, updated);

    const todo = productStore.todos.get(todoId);
    if (todo) {
      productStore.todos.set(todo.id, { ...todo, linkedDocIds: Array.from(new Set([...todo.linkedDocIds, doc.id])), updatedAt: new Date().toISOString() });
    }

    return updated;
  });

  app.delete("/:docId/link-todo/:todoId", async (request, reply) => {
    const { docId, todoId } = request.params as { docId: string; todoId: string };
    const doc = productStore.docs.get(docId);
    if (!doc || doc.deletedAt) {
      reply.status(404).send({ error: { code: "DOC_NOT_FOUND", message: "Doc not found" } });
      return;
    }
    const updated = {
      ...doc,
      linkedTodoIds: doc.linkedTodoIds.filter((id) => id !== todoId),
      updatedAt: new Date().toISOString(),
    };
    productStore.docs.set(doc.id, updated);
    return updated;
  });
}
