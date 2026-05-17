import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { DuplicateMatch, TodoCandidate, TodoItem, TodoPriority, TodoStatus } from "@planbee/shared";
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
  const readOnlyQuery = createReadOnlyTodoQueryResponse(productStore, sourceRawText);
  if (readOnlyQuery) {
    reply.send({
      sessionId,
      reply: readOnlyQuery.reply,
      cards: [{ type: "todo_query_result", payload: { todos: readOnlyQuery.todos } }],
    });
    return;
  }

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

export function createReadOnlyTodoQueryResponse(productStore: PlanBeeProductStore, message: string): { reply: string; todos: TodoItem[] } | undefined {
  if (!isReadOnlyTodoQuery(message)) return undefined;

  const query = buildTodoQueryFromMessage(message);
  const todos = Array.from(productStore.todos.values())
    .filter((todo) => !todo.deletedAt)
    .filter((todo) => query.statuses.includes(todo.status))
    .filter((todo) => !query.priority || todo.priority === query.priority)
    .filter((todo) => {
      if (!query.search) return true;
      return todo.title.toLowerCase().includes(query.search)
        || (todo.description ?? "").toLowerCase().includes(query.search)
        || todo.type.toLowerCase().includes(query.search)
        || (todo.sourceRawText ?? "").toLowerCase().includes(query.search);
    })
    .sort(compareTodosForAgentReply)
    .slice(0, 8);

  return {
    todos,
    reply: formatTodoQueryReply(todos),
  };
}

export function isReadOnlyTodoQuery(message: string): boolean {
  const normalized = message.trim().toLowerCase();
  if (!normalized) return false;

  const hasTodoContext = /todo|待办|任务|事项|p[1-4]|优先级|完成|归档|active|waiting|done/.test(normalized);
  const hasQueryIntent = /哪些|有什么|有没有|查询|查看|列出|显示|搜索|找一下|找出|list|show|what|find|search/.test(normalized);
  const hasWriteIntent = /新增|添加|创建|加一个|帮我加|写入|删除|归档|修改|改成|更新|标记|设为|整理成待办|整理待办|提取待办|抽取待办|保存/.test(normalized);
  return hasTodoContext && hasQueryIntent && !hasWriteIntent;
}

function buildTodoQueryFromMessage(message: string): { statuses: TodoStatus[]; priority?: TodoPriority; search?: string } {
  const normalized = message.trim().toLowerCase();
  const priority = extractPriority(normalized);
  const statuses = extractStatuses(normalized);
  const search = extractSearchTerm(normalized, priority);
  return { statuses, priority, search };
}

function extractPriority(normalized: string): TodoPriority | undefined {
  const priorityMatch = normalized.match(/p([1-4])/i);
  if (priorityMatch) return `P${priorityMatch[1]}` as TodoPriority;
  if (/最高优先级|高优先级|紧急/.test(normalized)) return "P1";
  return undefined;
}

function extractStatuses(normalized: string): TodoStatus[] {
  if (/已完成|完成了|done/.test(normalized)) return ["done"];
  if (/归档|archived/.test(normalized)) return ["archived"];
  if (/等待|waiting/.test(normalized)) return ["waiting"];
  if (/进行中|in[_\s-]?progress/.test(normalized)) return ["in_progress"];
  if (/active|未完成|待处理|打开|open/.test(normalized)) return ["active", "in_progress", "waiting"];
  return ["active", "in_progress", "waiting"];
}

function extractSearchTerm(normalized: string, priority: TodoPriority | undefined): string | undefined {
  let cleaned = normalized
    .replace(/todo|待办|任务|事项|有哪些|有什么|有没有|查询|查看|列出|显示|搜索|找一下|找出|list|show|what|find|search/g, " ")
    .replace(/已完成|完成了|done|归档|archived|等待|waiting|进行中|in[_\s-]?progress|active|未完成|待处理|打开|open/g, " ")
    .replace(/最高优先级|高优先级|紧急|优先级/g, " ")
    .replace(/[？?，,。.]/g, " ")
  if (priority) cleaned = cleaned.replace(priority.toLowerCase(), " ");
  cleaned = cleaned.trim();
  return cleaned.length >= 2 ? cleaned : undefined;
}

function formatTodoQueryReply(todos: TodoItem[]): string {
  if (todos.length === 0) {
    return "没有找到匹配的 Todo。这是只读查询，未生成 ActionPlan，也没有写入数据库。";
  }

  const lines = todos.map((todo, index) => `${index + 1}. [${todo.priority}][${todo.status}] ${todo.title} · ${todo.type}`);
  return [`找到 ${todos.length} 条匹配的 Todo。这是只读查询，未生成 ActionPlan，也没有写入数据库。`, ...lines].join("\n");
}

function compareTodosForAgentReply(a: TodoItem, b: TodoItem): number {
  const priorityDelta = priorityRank(a.priority) - priorityRank(b.priority);
  if (priorityDelta !== 0) return priorityDelta;
  if (a.dueAt && b.dueAt) {
    const dueDelta = new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    if (dueDelta !== 0) return dueDelta;
  }
  if (a.dueAt) return -1;
  if (b.dueAt) return 1;
  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
}

function priorityRank(priority: TodoPriority): number {
  switch (priority) {
    case "P1": return 1;
    case "P2": return 2;
    case "P3": return 3;
    case "P4": return 4;
  }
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
