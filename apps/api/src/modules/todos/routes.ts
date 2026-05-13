import { Router, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import type { TodoItem, TodoPriority, TodoStatus } from "@planbee/shared";
import type { PlanBeeStore } from "../../store/in-memory-store";

export function createTodosRouter(store: PlanBeeStore): Router {
  const router = Router();

  router.get("/", (request: Request, response: Response) => {
    const search = String(request.query.search ?? "").toLowerCase();
    const status = String(request.query.status ?? "");
    const todos = Array.from(store.todos.values()).filter((todo) => {
      const matchesSearch = !search || todo.title.toLowerCase().includes(search) || (todo.description ?? "").toLowerCase().includes(search);
      const matchesStatus = !status || status.split(",").includes(todo.status);
      return matchesSearch && matchesStatus && !todo.deletedAt;
    });
    response.json({ items: todos, total: todos.length });
  });

  router.post("/", (request: Request, response: Response) => {
    const body = request.body as Partial<TodoItem>;
    if (!body.title?.trim()) {
      response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "title is required" } });
      return;
    }

    const now = new Date().toISOString();
    const todo: TodoItem = {
      id: `todo_${randomUUID()}`,
      workspaceId: body.workspaceId ?? "default",
      title: body.title.trim(),
      description: body.description,
      status: body.status ?? "active",
      priority: body.priority ?? "P3",
      type: body.type ?? "整理",
      dueAt: body.dueAt,
      links: body.links ?? [],
      createdVia: body.createdVia ?? "manual",
      linkedDocIds: body.linkedDocIds ?? [],
      createdAt: now,
      updatedAt: now,
    };
    store.todos.set(todo.id, todo);
    response.status(201).json(todo);
  });

  router.get("/:todoId", (request: Request, response: Response) => {
    const todo = store.todos.get(request.params.todoId);
    if (!todo || todo.deletedAt) {
      response.status(404).json({ error: { code: "TODO_NOT_FOUND", message: "Todo not found" } });
      return;
    }
    response.json(todo);
  });

  router.patch("/:todoId", (request: Request, response: Response) => {
    const todo = store.todos.get(request.params.todoId);
    if (!todo || todo.deletedAt) {
      response.status(404).json({ error: { code: "TODO_NOT_FOUND", message: "Todo not found" } });
      return;
    }
    const body = request.body as Partial<TodoItem>;
    const updated: TodoItem = {
      ...todo,
      title: body.title ?? todo.title,
      description: body.description ?? todo.description,
      status: (body.status as TodoStatus | undefined) ?? todo.status,
      priority: (body.priority as TodoPriority | undefined) ?? todo.priority,
      type: body.type ?? todo.type,
      dueAt: body.dueAt ?? todo.dueAt,
      updatedAt: new Date().toISOString(),
    };
    store.todos.set(updated.id, updated);
    response.json(updated);
  });

  router.post("/:todoId/complete", (request: Request, response: Response) => {
    updateStatus(store, request.params.todoId, "done", response);
  });

  router.post("/:todoId/archive", (request: Request, response: Response) => {
    updateStatus(store, request.params.todoId, "archived", response);
  });

  router.delete("/:todoId", (request: Request, response: Response) => {
    updateStatus(store, request.params.todoId, "archived", response);
  });

  return router;
}

function updateStatus(store: PlanBeeStore, todoId: string, status: TodoStatus, response: Response): void {
  const todo = store.todos.get(todoId);
  if (!todo || todo.deletedAt) {
    response.status(404).json({ error: { code: "TODO_NOT_FOUND", message: "Todo not found" } });
    return;
  }
  const now = new Date().toISOString();
  const updated: TodoItem = {
    ...todo,
    status,
    completedAt: status === "done" ? now : todo.completedAt,
    archivedAt: status === "archived" ? now : todo.archivedAt,
    updatedAt: now,
  };
  store.todos.set(todo.id, updated);
  response.json(updated);
}
