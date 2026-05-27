import type { AgentAction, MarkdownDocument, MarkdownDocumentSourceType, TodoItem, TodoPriority, TodoStatus } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { createDocId, createTodoId } from "../shared/ids";
import { appendAuditEvent } from "./audit.service";
import { linkDocToTodo, unlinkDocFromTodo } from "./doc-link.service";

const TODO_PRIORITIES: readonly TodoPriority[] = ["P1", "P2", "P3", "P4"];
const TODO_STATUSES: readonly TodoStatus[] = ["active", "in_progress", "waiting", "done", "archived"];

export function executeConfirmedAction(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction, executedAt: string): AgentAction {
  if (action.status === "executed") {
    return action;
  }

  if (action.type === "create_todo") {
    return executeCreateTodoAction(productStore, workspaceId, action, executedAt);
  }

  if (action.type === "update_todo") {
    return executeUpdateTodoAction(productStore, workspaceId, action, executedAt);
  }

  if (action.type === "complete_todo") {
    return executeTodoStatusAction(productStore, workspaceId, action, "done", executedAt);
  }

  if (action.type === "archive_todo" || action.type === "delete_todo") {
    return executeTodoStatusAction(productStore, workspaceId, action, "archived", executedAt);
  }

  if (action.type === "create_doc") {
    return executeCreateDocAction(productStore, workspaceId, action, executedAt);
  }

  if (action.type === "link_doc" || action.type === "unlink_doc") {
    return executeDocLinkAction(productStore, workspaceId, action, action.type === "link_doc", executedAt);
  }

  return { ...action, status: "failed", error: `Unsupported action type: ${action.type}`, executedAt };
}

function executeCreateTodoAction(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction, executedAt: string): AgentAction {
  const payload = action.payload;
  if (typeof payload.title !== "string" || !payload.title.trim()) {
    return { ...action, status: "failed", error: "create_todo payload.title is required", executedAt };
  }

  const todo: TodoItem = {
    id: payload.id ?? createTodoId(),
    workspaceId,
    title: payload.title.trim(),
    description: typeof payload.description === "string" ? payload.description : undefined,
    status: payload.status ?? "active",
    priority: payload.priority ?? "P3",
    type: resolveConfiguredType(productStore, payload.type),
    dueAt: typeof payload.dueAt === "string" ? payload.dueAt : undefined,
    links: Array.isArray(payload.links) ? payload.links : [],
    sourceRawText: typeof payload.sourceRawText === "string" ? payload.sourceRawText : undefined,
    sourceSessionId: typeof payload.sourceSessionId === "string" ? payload.sourceSessionId : undefined,
    sourceDocId: typeof payload.sourceDocId === "string" ? payload.sourceDocId : undefined,
    createdVia: "agent",
    linkedDocIds: Array.isArray(payload.linkedDocIds) ? payload.linkedDocIds.filter((id): id is string => typeof id === "string") : [],
    createdAt: executedAt,
    updatedAt: executedAt,
  };

  if (!todo.type) return { ...action, status: "failed", error: "create_todo payload.type must match a configured Todo type", executedAt };
  productStore.todos.set(todo.id, todo);
  appendAuditEvent(productStore, { workspaceId, actorType: "agent", eventType: "todo_created", targetType: "todo", targetId: todo.id, payload: { actionType: action.type, actionId: action.id, after: todo }, createdAt: executedAt });
  return { ...action, status: "executed", result: { todoId: todo.id }, executedAt };
}

function executeCreateDocAction(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction, executedAt: string): AgentAction {
  const payload = action.payload;
  const title = typeof payload.title === "string" ? payload.title.trim() : "PlanBee Agent Document";
  const content = typeof payload.content === "string" ? payload.content : typeof payload.markdown === "string" ? payload.markdown : "";
  if (!title) return { ...action, status: "failed", error: "create_doc payload.title is required", executedAt };
  const doc: MarkdownDocument = {
    id: typeof payload.id === "string" ? payload.id : createDocId(),
    workspaceId,
    title,
    content,
    sourceType: toDocSourceType(payload.sourceType),
    sourceSessionId: typeof payload.sourceSessionId === "string" ? payload.sourceSessionId : undefined,
    linkedTodoIds: Array.isArray(payload.linkedTodoIds) ? payload.linkedTodoIds.filter((id): id is string => typeof id === "string") : [],
    tags: Array.isArray(payload.tags) ? payload.tags.filter((tag): tag is string => typeof tag === "string") : [],
    createdAt: executedAt,
    updatedAt: executedAt,
  };
  productStore.docs.set(doc.id, doc);
  for (const todoId of doc.linkedTodoIds) {
    const todo = productStore.todos.get(todoId);
    if (todo && todo.workspaceId === workspaceId && !todo.deletedAt) productStore.todos.set(todo.id, { ...todo, linkedDocIds: Array.from(new Set([...todo.linkedDocIds, doc.id])), updatedAt: executedAt });
  }
  appendAuditEvent(productStore, { workspaceId, actorType: "agent", eventType: "doc_created", targetType: "doc", targetId: doc.id, payload: { actionType: action.type, actionId: action.id, after: doc }, createdAt: executedAt });
  return { ...action, status: "executed", result: { docId: doc.id }, executedAt };
}

function executeDocLinkAction(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction, shouldLink: boolean, executedAt: string): AgentAction {
  const docId = typeof action.payload.docId === "string" ? action.payload.docId : undefined;
  const todoId = typeof action.payload.todoId === "string" ? action.payload.todoId : action.targetId;
  if (!docId || !todoId) return { ...action, status: "failed", error: `${action.type} requires docId and todoId`, executedAt };
  const result = shouldLink
    ? linkDocToTodo(productStore, workspaceId, docId, todoId, executedAt)
    : unlinkDocFromTodo(productStore, workspaceId, docId, todoId, executedAt);
  if (result.status === "doc_not_found") return { ...action, status: "failed", error: `${action.type} doc not found`, executedAt };
  if (result.status === "todo_not_found") return { ...action, status: "failed", error: `${action.type} Todo not found`, executedAt };
  appendAuditEvent(productStore, { workspaceId, actorType: "agent", eventType: shouldLink ? "doc_todo_linked" : "doc_todo_unlinked", targetType: "doc", targetId: result.doc.id, payload: { actionType: action.type, actionId: action.id, todoId: result.todo.id }, createdAt: executedAt });
  return { ...action, status: "executed", result: { docId: result.doc.id, todoId: result.todo.id, linked: shouldLink }, executedAt };
}

function executeUpdateTodoAction(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction, executedAt: string): AgentAction {
  const todo = findTargetTodo(productStore, workspaceId, action);
  if (!todo) {
    return { ...action, status: "failed", error: "update_todo target Todo not found", executedAt };
  }

  const payload = action.payload;
  const nextTitle = typeof payload.title === "string" ? payload.title.trim() : undefined;
  if (typeof payload.title === "string" && !nextTitle) {
    return { ...action, status: "failed", error: "update_todo payload.title cannot be empty", executedAt };
  }

  const nextStatus = isTodoStatus(payload.status) ? payload.status : todo.status;
  const dueAt = payload.dueAt === null ? undefined : typeof payload.dueAt === "string" ? payload.dueAt : todo.dueAt;
  const updated: TodoItem = {
    ...todo,
    title: nextTitle ?? todo.title,
    description: typeof payload.description === "string" ? payload.description : todo.description,
    status: nextStatus,
    priority: isTodoPriority(payload.priority) ? payload.priority : todo.priority,
    type: payload.type === undefined ? todo.type : resolveConfiguredType(productStore, payload.type),
    dueAt,
    completedAt: nextStatus === "done" ? executedAt : todo.completedAt,
    archivedAt: nextStatus === "archived" ? executedAt : todo.archivedAt,
    updatedAt: executedAt,
  };

  if (!updated.type) return { ...action, status: "failed", error: "update_todo payload.type must match a configured Todo type", executedAt };
  productStore.todos.set(updated.id, updated);
  appendAuditEvent(productStore, { workspaceId, actorType: "agent", eventType: "todo_updated", targetType: "todo", targetId: updated.id, payload: { actionType: action.type, actionId: action.id, before: todo, after: updated }, createdAt: executedAt });
  return { ...action, status: "executed", result: { todoId: updated.id }, executedAt };
}

function executeTodoStatusAction(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction, status: TodoStatus, executedAt: string): AgentAction {
  const todo = findTargetTodo(productStore, workspaceId, action);
  if (!todo) {
    return { ...action, status: "failed", error: `${action.type} target Todo not found`, executedAt };
  }

  const updated: TodoItem = {
    ...todo,
    status,
    completedAt: status === "done" ? executedAt : todo.completedAt,
    archivedAt: status === "archived" ? executedAt : todo.archivedAt,
    updatedAt: executedAt,
  };
  productStore.todos.set(updated.id, updated);
  appendAuditEvent(productStore, { workspaceId, actorType: "agent", eventType: status === "done" ? "todo_completed" : "todo_archived", targetType: "todo", targetId: updated.id, payload: { actionType: action.type, actionId: action.id, before: todo, after: updated }, createdAt: executedAt });
  return { ...action, status: "executed", result: { todoId: updated.id, status }, executedAt };
}

function findTargetTodo(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction): TodoItem | undefined {
  const targetId = action.targetId ?? (typeof action.payload.todoId === "string" ? action.payload.todoId : undefined);
  if (!targetId) return undefined;
  const todo = productStore.todos.get(targetId);
  if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) return undefined;
  return todo;
}

function resolveConfiguredType(productStore: PlanBeeProductStore, value: unknown): string {
  const requested = typeof value === "string" && value.trim() ? value.trim() : "整理";
  const configuredTypes = Array.from(productStore.types.values());
  if (configuredTypes.length === 0) return requested;
  const match = configuredTypes.find((type) => type.name === requested || type.id === requested);
  if (match) return match.name;
  const fallback = configuredTypes.find((type) => type.name === "整理") ?? configuredTypes.sort((left, right) => left.sortOrder - right.sortOrder)[0];
  if (requested === "整理" && fallback) return fallback.name;
  return "";
}

function isTodoPriority(value: unknown): value is TodoPriority {
  return typeof value === "string" && TODO_PRIORITIES.includes(value as TodoPriority);
}

function isTodoStatus(value: unknown): value is TodoStatus {
  return typeof value === "string" && TODO_STATUSES.includes(value as TodoStatus);
}

function toDocSourceType(value: unknown): MarkdownDocumentSourceType {
  return value === "agent_chat" || value === "decision_council" || value === "manual" || value === "idea_note" ? value : "agent_chat";
}
