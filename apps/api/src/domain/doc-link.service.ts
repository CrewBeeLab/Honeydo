import type { MarkdownDocument, TodoItem } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { nowIso } from "../shared/time";

export type DocTodoLinkResult =
  | { status: "linked" | "unlinked"; doc: MarkdownDocument; todo: TodoItem }
  | { status: "doc_not_found" }
  | { status: "todo_not_found" };

export function linkDocToTodo(productStore: PlanBeeProductStore, workspaceId: string, docId: string, todoId: string): DocTodoLinkResult {
  const doc = productStore.docs.get(docId);
  if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) return { status: "doc_not_found" };

  const todo = productStore.todos.get(todoId);
  if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) return { status: "todo_not_found" };

  const updatedAt = nowIso();
  const updatedDoc: MarkdownDocument = {
    ...doc,
    linkedTodoIds: Array.from(new Set([...doc.linkedTodoIds, todo.id])),
    updatedAt,
  };
  const updatedTodo: TodoItem = {
    ...todo,
    linkedDocIds: Array.from(new Set([...todo.linkedDocIds, doc.id])),
    updatedAt,
  };

  productStore.docs.set(updatedDoc.id, updatedDoc);
  productStore.todos.set(updatedTodo.id, updatedTodo);

  return { status: "linked", doc: updatedDoc, todo: updatedTodo };
}

export function unlinkDocFromTodo(productStore: PlanBeeProductStore, workspaceId: string, docId: string, todoId: string): DocTodoLinkResult {
  const doc = productStore.docs.get(docId);
  if (!doc || doc.deletedAt || doc.workspaceId !== workspaceId) return { status: "doc_not_found" };

  const todo = productStore.todos.get(todoId);
  if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) return { status: "todo_not_found" };

  const updatedAt = nowIso();
  const updatedDoc: MarkdownDocument = {
    ...doc,
    linkedTodoIds: doc.linkedTodoIds.filter((id) => id !== todo.id),
    updatedAt,
  };
  const updatedTodo: TodoItem = {
    ...todo,
    linkedDocIds: todo.linkedDocIds.filter((id) => id !== doc.id),
    updatedAt,
  };

  productStore.docs.set(updatedDoc.id, updatedDoc);
  productStore.todos.set(updatedTodo.id, updatedTodo);

  return { status: "unlinked", doc: updatedDoc, todo: updatedTodo };
}

export function syncTodoDocLinks(productStore: PlanBeeProductStore, workspaceId: string, docId: string, linkedTodoIds: string[]): void {
  const linked = new Set(linkedTodoIds);
  const updatedAt = nowIso();
  for (const todo of productStore.todos.values()) {
    if (todo.workspaceId !== workspaceId) continue;
    const hasDoc = todo.linkedDocIds.includes(docId);
    const shouldHaveDoc = linked.has(todo.id) && !todo.deletedAt;
    if (hasDoc === shouldHaveDoc) continue;
    productStore.todos.set(todo.id, {
      ...todo,
      linkedDocIds: shouldHaveDoc ? Array.from(new Set([...todo.linkedDocIds, docId])) : todo.linkedDocIds.filter((id) => id !== docId),
      updatedAt,
    });
  }
}
