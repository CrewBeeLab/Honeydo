import type { FastifyInstance, FastifyReply } from "fastify";
import type { TodoItem, TodoPriority, TodoStatus } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { createTodoId } from "../../shared/ids";
import { nowIso } from "../../shared/time";

export function registerTodosRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.get("/", async (request) => {
    const query = request.query as { search?: string; status?: string; priority?: string; type?: string; createdVia?: string; dueFrom?: string; dueTo?: string };
    const search = String(query.search ?? "").toLowerCase();
    const status = splitQueryList(query.status);
    const priorities = splitQueryList(query.priority);
    const types = splitQueryList(query.type).map((value) => value.toLowerCase());
    const createdVia = splitQueryList(query.createdVia);
    const dueFrom = parseQueryDate(query.dueFrom);
    const dueTo = parseQueryDate(query.dueTo);
    const todos = Array.from(productStore.todos.values()).filter((todo) => {
      const matchesSearch = !search
        || todo.title.toLowerCase().includes(search)
        || (todo.description ?? "").toLowerCase().includes(search)
        || todo.type.toLowerCase().includes(search)
        || (todo.sourceRawText ?? "").toLowerCase().includes(search);
      const matchesStatus = status.length === 0 || status.includes(todo.status);
      const matchesPriority = priorities.length === 0 || priorities.includes(todo.priority);
      const matchesType = types.length === 0 || types.some((type) => todo.type.toLowerCase().includes(type));
      const matchesCreatedVia = createdVia.length === 0 || createdVia.includes(todo.createdVia);
      const dueTime = todo.dueAt ? new Date(todo.dueAt).getTime() : undefined;
      const matchesDueFrom = !dueFrom || (typeof dueTime === "number" && dueTime >= dueFrom.getTime());
      const matchesDueTo = !dueTo || (typeof dueTime === "number" && dueTime <= endOfDay(dueTo).getTime());
      return matchesSearch && matchesStatus && matchesPriority && matchesType && matchesCreatedVia && matchesDueFrom && matchesDueTo && !todo.deletedAt;
    });
    return { items: todos, total: todos.length };
  });

  app.post("/", async (request, reply) => {
    const body = request.body as Partial<TodoItem>;
    if (!body.title?.trim()) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "title is required"));
      return;
    }

    const now = nowIso();
    const todo: TodoItem = {
      id: createTodoId(),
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
    productStore.todos.set(todo.id, todo);
    reply.status(201).send(todo);
  });

  app.get("/:todoId", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    const todo = productStore.todos.get(todoId);
    if (!todo || todo.deletedAt) {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    return todo;
  });

  app.patch("/:todoId", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    const todo = productStore.todos.get(todoId);
    if (!todo || todo.deletedAt) {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    const body = request.body as Partial<TodoItem> & { dueAt?: string | null };
    const updated: TodoItem = {
      ...todo,
      title: body.title ?? todo.title,
      description: body.description ?? todo.description,
      status: (body.status as TodoStatus | undefined) ?? todo.status,
      priority: (body.priority as TodoPriority | undefined) ?? todo.priority,
      type: body.type ?? todo.type,
      dueAt: body.dueAt === null ? undefined : body.dueAt ?? todo.dueAt,
      updatedAt: nowIso(),
    };
    productStore.todos.set(updated.id, updated);
    return updated;
  });

  app.post("/:todoId/complete", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    return updateTodoStatus(productStore, todoId, "done", reply);
  });

  app.post("/:todoId/archive", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    return updateTodoStatus(productStore, todoId, "archived", reply);
  });

  app.delete("/:todoId", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    return updateTodoStatus(productStore, todoId, "archived", reply);
  });
}

function splitQueryList(value: string | undefined): string[] {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseQueryDate(value: string | undefined): Date | undefined {
  if (!value?.trim()) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function endOfDay(date: Date): Date {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

function updateTodoStatus(productStore: PlanBeeProductStore, todoId: string, status: TodoStatus, reply: FastifyReply): TodoItem | undefined {
  const todo = productStore.todos.get(todoId);
  if (!todo || todo.deletedAt) {
    reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
    return undefined;
  }
  const now = nowIso();
  const updated: TodoItem = {
    ...todo,
    status,
    completedAt: status === "done" ? now : todo.completedAt,
    archivedAt: status === "archived" ? now : todo.archivedAt,
    updatedAt: now,
  };
  productStore.todos.set(todo.id, updated);
  return updated;
}
