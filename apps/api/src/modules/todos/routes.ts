import type { FastifyInstance, FastifyReply } from "fastify";
import type { TodoItem, TodoPriority, TodoStatus } from "@honeydo/shared";
import { appendAuditEvent } from "../../domain/audit.service";
import { linkDocToTodo, unlinkDocFromTodo } from "../../domain/doc-link.service";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { createTodoId } from "../../shared/ids";
import { getWorkspaceId } from "../../shared/request-context";
import { nowIso } from "../../shared/time";

export function registerTodosRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.get("/", async (request) => {
    const query = request.query as { search?: string; status?: string; priority?: string; type?: string; createdVia?: string; dueFrom?: string; dueTo?: string; limit?: string; cursor?: string; sort?: string; order?: string };
    const workspaceId = getWorkspaceId(request);
    const search = String(query.search ?? "").toLowerCase();
    const status = splitQueryList(query.status);
    const priorities = splitQueryList(query.priority);
    const types = splitQueryList(query.type).map((value) => value.toLowerCase());
    const createdVia = splitQueryList(query.createdVia);
    const dueFrom = parseQueryDate(query.dueFrom);
    const dueTo = parseQueryDate(query.dueTo);
    const todos = Array.from(productStore.todos.values()).filter((todo) => {
      const matchesWorkspace = todo.workspaceId === workspaceId;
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
      return matchesWorkspace && matchesSearch && matchesStatus && matchesPriority && matchesType && matchesCreatedVia && matchesDueFrom && matchesDueTo && !todo.deletedAt;
    });
    const sorted = sortTodos(todos, query.sort, query.order);
    const page = paginate(sorted, query.limit, query.cursor);
    return { items: page.items, total: todos.length, nextCursor: page.nextCursor };
  });

  app.post("/", async (request, reply) => {
    const body = request.body as Partial<TodoItem>;
    const workspaceId = getWorkspaceId(request);
    if (!body.title?.trim()) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "title is required"));
      return;
    }

    const now = nowIso();
    const todo: TodoItem = {
      id: createTodoId(),
      workspaceId,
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
    appendAuditEvent(productStore, { workspaceId, eventType: "todo_created", targetType: "todo", targetId: todo.id, payload: { after: todo } });
    reply.status(201).send(todo);
  });

  app.get("/:todoId", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    const workspaceId = getWorkspaceId(request);
    const todo = productStore.todos.get(todoId);
    if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    return todo;
  });

  app.patch("/:todoId", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    const workspaceId = getWorkspaceId(request);
    const todo = productStore.todos.get(todoId);
    if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) {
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
      links: Array.isArray(body.links) ? body.links : todo.links,
      updatedAt: nowIso(),
    };
    productStore.todos.set(updated.id, updated);
    appendAuditEvent(productStore, { workspaceId, eventType: "todo_updated", targetType: "todo", targetId: updated.id, payload: { before: todo, after: updated } });
    return updated;
  });

  app.post("/:todoId/complete", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    return updateTodoStatus(productStore, getWorkspaceId(request), todoId, "done", reply);
  });

  app.post("/:todoId/archive", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    return updateTodoStatus(productStore, getWorkspaceId(request), todoId, "archived", reply);
  });

  app.delete("/:todoId", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    return updateTodoStatus(productStore, getWorkspaceId(request), todoId, "archived", reply);
  });

  app.post("/:todoId/link-doc", async (request, reply) => {
    const { todoId } = request.params as { todoId: string };
    const docId = (request.body as { docId?: string }).docId;
    if (!docId) {
      reply.status(400).send(apiError("VALIDATION_ERROR", "docId is required"));
      return;
    }

    const workspaceId = getWorkspaceId(request);
    const result = linkDocToTodo(productStore, workspaceId, docId, todoId);
    if (result.status === "todo_not_found") {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    if (result.status === "doc_not_found") {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    appendAuditEvent(productStore, { workspaceId, eventType: "todo_doc_linked", targetType: "todo", targetId: result.todo.id, payload: { docId } });
    return result.todo;
  });

  app.delete("/:todoId/link-doc/:docId", async (request, reply) => {
    const { todoId, docId } = request.params as { todoId: string; docId: string };
    const workspaceId = getWorkspaceId(request);
    const result = unlinkDocFromTodo(productStore, workspaceId, docId, todoId);
    if (result.status === "todo_not_found") {
      reply.status(404).send(apiError("TODO_NOT_FOUND", "Todo not found"));
      return;
    }
    if (result.status === "doc_not_found") {
      reply.status(404).send(apiError("DOC_NOT_FOUND", "Doc not found"));
      return;
    }
    appendAuditEvent(productStore, { workspaceId, eventType: "todo_doc_unlinked", targetType: "todo", targetId: result.todo.id, payload: { docId } });
    return result.todo;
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

function sortTodos(todos: TodoItem[], sort: string | undefined, order: string | undefined): TodoItem[] {
  const direction = order === "asc" ? 1 : -1;
  const field = sort === "createdAt" || sort === "updatedAt" || sort === "dueAt" || sort === "priority" || sort === "title" ? sort : "updatedAt";
  return [...todos].sort((left, right) => {
    if (field === "priority") return direction * (priorityRank(left.priority) - priorityRank(right.priority));
    if (field === "title") return direction * left.title.localeCompare(right.title);
    const leftTime = left[field] ? new Date(left[field]).getTime() : 0;
    const rightTime = right[field] ? new Date(right[field]).getTime() : 0;
    return direction * (leftTime - rightTime);
  });
}

function priorityRank(priority: TodoPriority): number {
  return { P1: 1, P2: 2, P3: 3, P4: 4 }[priority];
}

function paginate<T extends { id: string }>(items: T[], limitValue: string | undefined, cursor: string | undefined): { items: T[]; nextCursor?: string } {
  const parsedLimit = Number(limitValue);
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(Math.floor(parsedLimit), 100) : items.length;
  const startIndex = cursor ? Math.max(items.findIndex((item) => item.id === cursor) + 1, 0) : 0;
  const pageItems = items.slice(startIndex, startIndex + limit);
  const nextItem = items[startIndex + limit];
  return { items: pageItems, nextCursor: nextItem?.id };
}

function updateTodoStatus(productStore: HoneydoProductStore, workspaceId: string, todoId: string, status: TodoStatus, reply: FastifyReply): TodoItem | undefined {
  const todo = productStore.todos.get(todoId);
  if (!todo || todo.deletedAt || todo.workspaceId !== workspaceId) {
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
  appendAuditEvent(productStore, { workspaceId, eventType: status === "done" ? "todo_completed" : "todo_archived", targetType: "todo", targetId: updated.id, payload: { before: todo, after: updated } });
  return updated;
}
