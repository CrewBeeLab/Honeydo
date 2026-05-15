import type { AgentAction, TodoItem } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { createTodoId } from "../shared/ids";

export function executeConfirmedAction(productStore: PlanBeeProductStore, workspaceId: string, action: AgentAction, executedAt: string): AgentAction {
  if (action.status === "executed") {
    return action;
  }

  if (action.type === "create_todo") {
    return executeCreateTodoAction(productStore, workspaceId, action, executedAt);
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
