import type { AgentAction, TodoItem, TodoPriority, TodoStatus } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { createTodoId } from "../shared/ids";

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
    type: typeof payload.type === "string" ? payload.type : "整理",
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

  productStore.todos.set(todo.id, todo);
  return { ...action, status: "executed", result: { todoId: todo.id }, executedAt };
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
    type: typeof payload.type === "string" && payload.type.trim() ? payload.type.trim() : todo.type,
    dueAt,
    completedAt: nextStatus === "done" ? executedAt : todo.completedAt,
    archivedAt: nextStatus === "archived" ? executedAt : todo.archivedAt,
    updatedAt: executedAt,
  };

  productStore.todos.set(updated.id, updated);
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
  return { ...action, status: "executed", result: { todoId: updated.id, status }, executedAt };
}

function findTargetTodo(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction): TodoItem | undefined {
  const targetId = action.targetId ?? (typeof action.payload.todoId === "string" ? action.payload.todoId : undefined);
  if (!targetId) return undefined;
  const todo = productStore.todos.get(targetId);
  if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) return undefined;
  return todo;
}

function isTodoPriority(value: unknown): value is TodoPriority {
  return typeof value === "string" && TODO_PRIORITIES.includes(value as TodoPriority);
}

function isTodoStatus(value: unknown): value is TodoStatus {
  return typeof value === "string" && TODO_STATUSES.includes(value as TodoStatus);
}
