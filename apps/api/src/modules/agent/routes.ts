import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { DuplicateMatch, TodoCandidate } from "@planbee/shared";
import { createActionPlan } from "../../domain/action-plan.service";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";

export function registerAgentRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/sessions", async () => ({ items: [] }));

  app.post("/sessions", async (_request, reply) => {
    reply.status(201).send({ id: createTimestampedId("session"), mode: "todo-agent" });
  });

  app.get("/sessions/:sessionId", async (request) => {
    const { sessionId } = request.params as { sessionId: string };
    return { id: sessionId, mode: "todo-agent" };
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

function createPendingTodoPlanFromAgentMessage(productStore: PlanBeeProductStore, sessionId: string, request: FastifyRequest, reply: FastifyReply): void {
  const body = request.body as { message?: string };
  const sourceRawText = body.message?.trim() || "未命名待办";
  const candidates = extractTodoCandidatesFromMessage(productStore, sourceRawText);
  const creatableCandidates = candidates.filter((candidate) => (candidate.duplicateMatches?.length ?? 0) === 0);
  const duplicateMatches = candidates.flatMap((candidate) => candidate.duplicateMatches ?? []);
  const plan = createActionPlan(productStore, {
    workspaceId: "default",
    sessionId,
    userMessage: sourceRawText,
    understanding: "我会先从输入中提取候选 Todo，并检查是否与现有事项重复；确认前不会写入数据库。",
    summary: `识别出 ${candidates.length} 条候选待办，其中 ${duplicateMatches.length} 条存在疑似重复。`,
    riskLevel: duplicateMatches.length > 0 || candidates.length > 1 ? "medium" : "low",
    actions: creatableCandidates.map((candidate) => ({
        type: "create_todo",
        previewText: `新增：${candidate.title}`,
        payload: { title: candidate.title, description: candidate.description, priority: candidate.priority ?? "P3", type: candidate.type ?? "整理", dueAt: candidate.dueAt, sourceRawText: candidate.sourceRawText, sourceSessionId: sessionId },
      })),
  });

  reply.send({
    sessionId,
    reply: duplicateMatches.length > 0
      ? "我已准备好候选待办，并发现疑似重复项；确认执行只会创建未重复候选。"
      : "我已准备好候选待办；确认前不会写入数据库。",
    cards: [
      { type: "understanding", payload: { text: plan.understanding } },
      { type: "candidate_todo", payload: { candidates } },
      ...(duplicateMatches.length > 0 ? [{ type: "duplicate_check", payload: { matches: duplicateMatches } }] : []),
      { type: "action_plan", payload: plan },
    ],
    actionPlanId: plan.id,
  });
}

export function extractTodoCandidatesFromMessage(productStore: PlanBeeProductStore, sourceRawText: string): TodoCandidate[] {
  const lines = sourceRawText
    .split(/\r?\n|[；;]/)
    .map((line) => line.replace(/^\s*[-*•\d.、]+\s*/, "").trim())
    .filter(Boolean);
  const titles = (lines.length > 1 ? lines : [sourceRawText]).map((line) => line.slice(0, 80));

  return titles.slice(0, 8).map((title, index) => {
    const duplicateMatches = findDuplicateMatches(productStore, title);
    return {
      id: `${createTimestampedId("candidate")}_${index}`,
      title,
      description: sourceRawText,
      priority: "P3",
      type: "整理",
      sourceRawText,
      confidence: lines.length > 1 ? 0.78 : 0.72,
      duplicateMatches,
      status: duplicateMatches.length > 0 ? "duplicate" : "pending",
    };
  });
}

function findDuplicateMatches(productStore: PlanBeeProductStore, candidateTitle: string): DuplicateMatch[] {
  const normalizedTitle = candidateTitle.trim().toLowerCase();
  return Array.from(productStore.todos.values())
    .filter((todo) => !todo.deletedAt && todo.status !== "archived" && todo.title.trim().toLowerCase() === normalizedTitle)
    .map((todo) => ({
      existingTodoId: todo.id,
      existingTitle: todo.title,
      similarity: 0.95,
      reason: "标题完全一致，需用户确认是否重复。",
      matchedFields: ["title"],
      suggestedAction: "ask_user" as const,
    }));
}
