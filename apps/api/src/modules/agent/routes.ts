import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AgentAction, AgentActionType, TodoCandidate, TodoItem, TodoPriority, TodoStatus } from "@planbee/shared";
import { createActionPlan } from "../../domain/action-plan.service";
import { findTodoDuplicateMatches } from "../../domain/dedupe.service";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { getWorkspaceId } from "../../shared/request-context";
import { appendChatMessage, createChatSession, ensureChatSession, listChatSessionMessages } from "../chat/chat-session-store";
import { readAgentBehaviorSettingsFromStore } from "../settings/settings-state";
import { buildAgentSessionReplayState } from "./session-replay";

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

function createPendingTodoPlanFromAgentMessage(productStore: PlanBeeProductStore, sessionId: string, request: FastifyRequest, reply: FastifyReply): void {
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

  const candidates = extractTodoCandidatesFromMessage(productStore, workspaceId, sourceRawText);
  const creatableCandidates = candidates.filter((candidate) => (candidate.duplicateMatches?.length ?? 0) === 0);
  const duplicateMatches = candidates.flatMap((candidate) => candidate.duplicateMatches ?? []);
  const plan = createActionPlan(productStore, {
    workspaceId,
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

  const response = {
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
  };
  appendChatMessage(productStore, { sessionId, role: "agent", content: response.reply, messageType: "candidate", payload: { candidates, duplicateMatches, actionPlanId: plan.id } });
  reply.send(response);
}

function createDocPreviewResponse(productStore: PlanBeeProductStore, sessionId: string, message: string): { sessionId: string; reply: string; cards: Array<{ type: string; payload: unknown }> } | undefined {
  if (!/总结|整理.*文档|生成.*文档|markdown|summary|summarize/i.test(message)) return undefined;
  const messages = Array.from(productStore.chatMessages.values()).filter((chatMessage) => chatMessage.sessionId === sessionId);
  const title = `Agent Summary - ${new Date().toISOString().slice(0, 10)}`;
  const transcript = messages
    .filter((chatMessage) => chatMessage.messageType !== "doc_preview")
    .slice(-12)
    .map((chatMessage) => `### ${chatMessage.role}\n\n${chatMessage.content}`)
    .join("\n\n");
  const markdown = `# ${title}\n\n## 背景\n\n${message}\n\n## 对话摘录\n\n${transcript || "暂无可总结对话。"}\n\n## 后续建议\n\n- [ ] 复核并保存这份 Agent Summary。\n`;
  return {
    sessionId,
    reply: "我已生成 Markdown 草稿预览；保存到 Docs 前请先复核。",
    cards: [{ type: "doc_preview", payload: { title, markdown, sourceType: "agent_chat", sourceSessionId: sessionId } }],
  };
}

function createTodoWriteActionPlanResponse(productStore: PlanBeeProductStore, workspaceId: string, sessionId: string, message: string): { sessionId: string; reply: string; cards: Array<{ type: string; payload: unknown }>; actionPlanId?: string } | undefined {
  const intent = parseTodoWriteIntent(productStore, workspaceId, message);
  if (!intent) return undefined;

  if (intent.targets.length !== 1) {
    const reply = intent.targets.length === 0
      ? "我没有找到明确的目标 Todo。请带上完整标题后再让我修改、完成或归档。"
      : `我找到 ${intent.targets.length} 条可能的目标 Todo。为避免误改，请补充更完整的标题。`;
    return {
      sessionId,
      reply: `${reply} 这次没有生成 ActionPlan，也没有写入数据库。`,
      cards: [{ type: "todo_query_result", payload: { todos: intent.targets } }],
    };
  }

  const target = intent.targets[0];
  const action = buildTodoWriteAction(intent.type, target, intent.payload);
  const plan = createActionPlan(productStore, {
    workspaceId: target.workspaceId,
    sessionId,
    userMessage: message,
    understanding: buildTodoWriteUnderstanding(intent.type, target, intent.payload),
    summary: action.previewText,
    riskLevel: intent.type === "archive_todo" || intent.type === "delete_todo" ? "medium" : "low",
    actions: [action],
  });

  return {
    sessionId,
    reply: "我已找到目标 Todo，并生成待确认的操作计划；确认前不会写入数据库。",
    cards: [
      { type: "understanding", payload: { text: plan.understanding } },
      { type: "action_plan", payload: plan },
    ],
    actionPlanId: plan.id,
  };
}

function parseTodoWriteIntent(productStore: PlanBeeProductStore, workspaceId: string, message: string): { type: AgentActionType; targets: TodoItem[]; payload: Record<string, unknown> } | undefined {
  const normalized = message.trim().toLowerCase();
  if (!normalized) return undefined;

  const type = parseTodoWriteActionType(normalized);
  if (!type) return undefined;

  const targets = findTodoTargetsForMessage(productStore, workspaceId, normalized);
  return { type, targets, payload: buildTodoWritePayload(type, normalized) };
}

function parseTodoWriteActionType(normalized: string): AgentActionType | undefined {
  if (/删除|delete|移除/.test(normalized)) return "delete_todo";
  if (/归档|archive/.test(normalized)) return "archive_todo";
  if (/标记.*完成|设为.*完成|完成这个|完成这条|mark.*done|complete/.test(normalized)) return "complete_todo";
  if (/改成|修改|更新|设为|改到|调整/.test(normalized)) return "update_todo";
  return undefined;
}

function buildTodoWritePayload(type: AgentActionType, normalized: string): Record<string, unknown> {
  if (type === "complete_todo" || type === "archive_todo" || type === "delete_todo") return {};

  const payload: Record<string, unknown> = {};
  const priority = extractPriority(normalized);
  if (priority) payload.priority = priority;

  const status = extractStatusForUpdate(normalized);
  if (status) payload.status = status;

  const todoType = extractTypeForUpdate(normalized);
  if (todoType) payload.type = todoType;

  const dueAt = extractDueAt(normalized);
  if (dueAt) payload.dueAt = dueAt;

  return payload;
}

function extractStatusForUpdate(normalized: string): TodoStatus | undefined {
  if (/设为.*等待|改成.*等待|waiting/.test(normalized)) return "waiting";
  if (/设为.*进行中|改成.*进行中|in[_\s-]?progress/.test(normalized)) return "in_progress";
  if (/设为.*active|改成.*active|重新打开/.test(normalized)) return "active";
  if (/设为.*完成|改成.*完成|done/.test(normalized)) return "done";
  return undefined;
}

function extractTypeForUpdate(normalized: string): string | undefined {
  const match = normalized.match(/(?:类型|type)\s*(?:改成|设为|为|=|:)\s*([\p{L}\p{N}_-]{1,20})/u);
  return match?.[1];
}

function findTodoTargetsForMessage(productStore: PlanBeeProductStore, workspaceId: string, normalizedMessage: string): TodoItem[] {
  const openTodos = Array.from(productStore.todos.values())
    .filter((todo) => todo.workspaceId === workspaceId && !todo.deletedAt && todo.status !== "archived")
    .sort((a, b) => b.title.length - a.title.length);

  const exactTitleMatches = openTodos.filter((todo) => normalizedMessage.includes(todo.title.toLowerCase()));
  if (exactTitleMatches.length > 0) return exactTitleMatches;

  const targetPhrase = extractTargetPhrase(normalizedMessage);
  if (!targetPhrase) return [];
  return openTodos.filter((todo) => {
    const title = todo.title.toLowerCase();
    return title.includes(targetPhrase) || targetPhrase.includes(title);
  });
}

function extractTargetPhrase(normalizedMessage: string): string | undefined {
  const beforeCommand = normalizedMessage
    .replace(/^(请|帮我|麻烦)?\s*(把|将|给)?\s*/, "")
    .split(/改成|修改|更新|设为|改到|调整|标记.*完成|完成|归档|删除|archive|delete|complete|mark.*done/)[0]
    .replace(/^(这个|这条|那个|那条)\s*/, "")
    .replace(/[？?，,。.]/g, " ")
    .trim();
  return beforeCommand.length >= 2 ? beforeCommand : undefined;
}

function buildTodoWriteAction(type: AgentActionType, target: TodoItem, payload: Record<string, unknown>): AgentAction {
  return {
    type,
    targetId: target.id,
    previewText: `${formatActionVerb(type)}：${target.title}${formatPayloadPreview(payload)}`,
    payload: { ...payload, todoId: target.id },
  };
}

function buildTodoWriteUnderstanding(type: AgentActionType, target: TodoItem, payload: Record<string, unknown>): string {
  const changePreview = formatPayloadPreview(payload) || `状态将变为 ${type === "complete_todo" ? "done" : type === "archive_todo" || type === "delete_todo" ? "archived" : "指定字段"}`;
  const riskNote = type === "delete_todo" ? "删除在 MVP 中会映射为 Archive，并需要用户确认。" : "确认前不会写入数据库。";
  return `我理解你要${formatActionVerb(type)} Todo「${target.title}」。${changePreview}。${riskNote}`;
}

function formatActionVerb(type: AgentActionType): string {
  switch (type) {
    case "update_todo": return "修改";
    case "complete_todo": return "完成";
    case "archive_todo": return "归档";
    case "delete_todo": return "删除/归档";
    default: return type;
  }
}

function formatPayloadPreview(payload: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof payload.priority === "string") parts.push(`priority=${payload.priority}`);
  if (typeof payload.status === "string") parts.push(`status=${payload.status}`);
  if (typeof payload.type === "string") parts.push(`type=${payload.type}`);
  return parts.length > 0 ? `（${parts.join("，")}）` : "";
}

export function createReadOnlyTodoQueryResponse(productStore: PlanBeeProductStore, workspaceIdOrMessage: string, maybeMessage?: string): { reply: string; todos: TodoItem[] } | undefined {
  const workspaceId = maybeMessage === undefined ? "default" : workspaceIdOrMessage;
  const message = maybeMessage ?? workspaceIdOrMessage;
  if (!isReadOnlyTodoQuery(message)) return undefined;

  const query = buildTodoQueryFromMessage(message);
  const todos = Array.from(productStore.todos.values())
    .filter((todo) => !todo.deletedAt)
    .filter((todo) => todo.workspaceId === workspaceId)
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

export function extractTodoCandidatesFromMessage(productStore: PlanBeeProductStore, workspaceIdOrText: string, maybeSourceRawText?: string): TodoCandidate[] {
  const workspaceId = maybeSourceRawText === undefined ? "default" : workspaceIdOrText;
  const sourceRawText = maybeSourceRawText ?? workspaceIdOrText;
  const lines = sourceRawText
    .split(/\r?\n|[；;]/)
    .map((line) => line.replace(/^\s*[-*•\d.、]+\s*/, "").trim())
    .filter(Boolean);
  const titles = (lines.length > 1 ? lines : [sourceRawText]).map((line) => line.slice(0, 80));

  return titles.slice(0, 8).map((title, index) => {
      const dueAt = extractDueAt(sourceRawText);
      const duplicateMatches = findTodoDuplicateMatches(productStore, { title, description: sourceRawText, sourceRawText, dueAt }, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    return {
      id: `${createTimestampedId("candidate")}_${index}`,
      title,
      description: sourceRawText,
      priority: "P3",
      type: "整理",
      dueAt,
      sourceRawText,
      confidence: lines.length > 1 ? 0.78 : 0.72,
      duplicateMatches,
      status: duplicateMatches.length > 0 ? "duplicate" : "pending",
    };
  });
}

function extractDueAt(text: string): string | undefined {
  const normalized = text.toLowerCase();
  const isoDate = normalized.match(/\b(20\d{2}-\d{1,2}-\d{1,2})\b/);
  if (isoDate) return toIsoDate(isoDate[1]);
  const today = new Date();
  if (/后天/.test(normalized)) return addDays(today, 2);
  if (/明天|tomorrow/.test(normalized)) return addDays(today, 1);
  if (/今天|today/.test(normalized)) return addDays(today, 0);
  const weekdayMatch = normalized.match(/(?:周|星期)([一二三四五六日天])/);
  if (weekdayMatch) return nextWeekday(today, weekdayToIndex(weekdayMatch[1]));
  return undefined;
}

function toIsoDate(value: string): string | undefined {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): string {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

function nextWeekday(date: Date, targetWeekday: number): string {
  const next = new Date(date);
  const delta = (targetWeekday - next.getDay() + 7) % 7 || 7;
  next.setDate(next.getDate() + delta);
  return next.toISOString().slice(0, 10);
}

function weekdayToIndex(value: string): number {
  if (value === "日" || value === "天") return 0;
  return "一二三四五六".indexOf(value) + 1;
}
