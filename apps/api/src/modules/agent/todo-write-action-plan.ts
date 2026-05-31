import type { AgentAction, AgentActionPlan, AgentActionType, CreateActionPlanInput, TodoItem, TodoStatus } from "@planbee/shared";
import { createActionPlan } from "../../domain/action-plan.service";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { extractTodoDueDate, extractTodoPriority } from "./todo-message-parsers";

export type CreateActionPlanForAgent = (input: CreateActionPlanInput) => Promise<AgentActionPlan>;

export async function createTodoWriteActionPlanResponse(productStore: PlanBeeProductStore, workspaceId: string, sessionId: string, message: string, agentRunId?: string, userMessageId?: string, createActionPlanForAgent?: CreateActionPlanForAgent): Promise<{ sessionId: string; reply: string; cards: Array<{ type: string; payload: unknown }>; actionPlanId?: string } | undefined> {
  const intent = parseTodoWriteIntent(productStore, workspaceId, message);
  if (!intent) return undefined;

  if (intent.targets.length !== 1) {
    const reply = intent.targets.length === 0
      ? "我没有找到明确的目标 Todo。请带上完整标题后再让我修改、完成或归档。"
      : `我找到 ${intent.targets.length} 条可能的目标 Todo。为避免误改，请补充更完整的标题。`;
    return {
      sessionId,
      reply: `${reply} 这次没有生成 ActionPlan，也没有写入数据库。`,
      cards: [intent.targets.length > 1
        ? { type: "target_selection", payload: { todos: intent.targets, originalMessage: message, intentType: intent.type, payload: intent.payload } }
        : { type: "todo_query_result", payload: { todos: intent.targets } }],
    };
  }

  const target = intent.targets[0];
  const action = buildTodoWriteAction(intent.type, target, intent.payload);
  const createPlan = createActionPlanForAgent ?? ((input: CreateActionPlanInput) => Promise.resolve(createActionPlan(productStore, input)));
  const plan = await createPlan({
    workspaceId: target.workspaceId,
    sessionId,
    agentRunId,
    userMessageId,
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
  const priority = extractTodoPriority(normalized);
  if (priority) payload.priority = priority;

  const status = extractStatusForUpdate(normalized);
  if (status) payload.status = status;

  const todoType = extractTypeForUpdate(normalized);
  if (todoType) payload.type = todoType;

  const dueAt = extractTodoDueDate(normalized);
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
