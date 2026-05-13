import { Router, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import type { MarkdownDocument, MarkdownDocumentSourceType } from "@planbee/shared";
import type { PlanBeeStore } from "../../store/in-memory-store";

export function createDocsRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.get("/", (_request: Request, response: Response) => {
    const docs = Array.from(store.docs.values()).filter((doc) => !doc.deletedAt);
    response.json({ items: docs, total: docs.length });
  });

  router.post("/", (request: Request, response: Response) => {
    const body = request.body as Partial<MarkdownDocument>;
    if (!body.title?.trim()) {
      response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "title is required" } });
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
    store.docs.set(doc.id, doc);
    response.status(201).json(doc);
  });

  router.get("/:docId", (request: Request, response: Response) => {
    const doc = store.docs.get(request.params.docId);
    if (!doc || doc.deletedAt) {
      response.status(404).json({ error: { code: "DOC_NOT_FOUND", message: "Doc not found" } });
      return;
    }
    response.json(doc);
  });

  router.patch("/:docId", (request: Request, response: Response) => {
    const doc = store.docs.get(request.params.docId);
    if (!doc || doc.deletedAt) {
      response.status(404).json({ error: { code: "DOC_NOT_FOUND", message: "Doc not found" } });
      return;
    }
    const body = request.body as Partial<MarkdownDocument>;
    const updated = { ...doc, ...body, id: doc.id, updatedAt: new Date().toISOString() };
    store.docs.set(doc.id, updated);
    response.json(updated);
  });

  router.post("/from-chat/draft", (request: Request, response: Response) => {
    const body = request.body as { title?: string; summary?: string };
    response.json({
      title: body.title ?? "PlanBee Chat Summary",
      content: `# ${body.title ?? "PlanBee Chat Summary"}\n\n## 摘要\n\n${body.summary ?? "待补充聊天总结。"}\n`,
      sourceType: "agent_chat",
    });
  });

  return router;
}
