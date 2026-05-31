import type { TodoItem as ApiTodoItem, TodoPriority, TodoStatus } from "@honeydo/shared"
import { apiClient } from "@/lib/api-client"
import type { Priority, WorkItem } from "@/types"

interface ListTodosResponse {
  items: ApiTodoItem[];
  total: number;
}

export interface TodoListFilters {
  search?: string;
  status?: string;
  priority?: string;
  type?: string;
  createdVia?: string;
  dueFrom?: string;
  dueTo?: string;
  limit?: number;
  sort?: "createdAt" | "updatedAt" | "dueAt" | "priority" | "title";
  order?: "asc" | "desc";
}

export interface CreateTodoRequest {
  title: string;
  description?: string;
  priority?: TodoPriority;
  type?: string;
  dueAt?: string;
}

export interface UpdateTodoRequest {
  todoId: string;
  title?: string;
  description?: string;
  status?: TodoStatus;
  priority?: TodoPriority;
  type?: string;
  dueAt?: string | null;
  links?: Array<{ title: string; url: string }>;
}

const PRIORITY_RANK: Record<TodoPriority, number> = {
  P1: 1,
  P2: 2,
  P3: 3,
  P4: 4,
}

const PRIORITY_NAME: Record<TodoPriority, string> = {
  P1: "Critical",
  P2: "High",
  P3: "Normal",
  P4: "Low",
}

export async function listTodos(filters: TodoListFilters = {}): Promise<WorkItem[]> {
  const params = new URLSearchParams()
  if (filters.search?.trim()) params.set("search", filters.search.trim())
  if (filters.status) params.set("status", filters.status)
  if (filters.priority) params.set("priority", filters.priority)
  if (filters.type?.trim()) params.set("type", filters.type.trim())
  if (filters.createdVia) params.set("createdVia", filters.createdVia)
  if (filters.dueFrom) params.set("dueFrom", filters.dueFrom)
  if (filters.dueTo) params.set("dueTo", filters.dueTo)
  if (filters.limit) params.set("limit", String(filters.limit))
  if (filters.sort) params.set("sort", filters.sort)
  if (filters.order) params.set("order", filters.order)
  const query = params.toString()
  const response = await apiClient<ListTodosResponse>(`/todos/${query ? `?${query}` : ""}`)
  return response.items.map(mapApiTodoToWorkItem)
}

export async function createTodo(input: CreateTodoRequest): Promise<WorkItem> {
  const todo = await apiClient<ApiTodoItem>("/todos/", {
    method: "POST",
    body: JSON.stringify(input),
  })
  return mapApiTodoToWorkItem(todo)
}

export async function completeTodo(todoId: string): Promise<WorkItem> {
  const todo = await apiClient<ApiTodoItem>(`/todos/${todoId}/complete`, { method: "POST" })
  return mapApiTodoToWorkItem(todo)
}

export async function updateTodo(input: UpdateTodoRequest): Promise<WorkItem> {
  const { todoId, ...body } = input
  const todo = await apiClient<ApiTodoItem>(`/todos/${todoId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
  return mapApiTodoToWorkItem(todo)
}

export async function archiveTodo(todoId: string): Promise<WorkItem> {
  const todo = await apiClient<ApiTodoItem>(`/todos/${todoId}/archive`, { method: "POST" })
  return mapApiTodoToWorkItem(todo)
}

export async function deleteTodo(todoId: string): Promise<WorkItem> {
  const todo = await apiClient<ApiTodoItem>(`/todos/${todoId}`, { method: "DELETE" })
  return mapApiTodoToWorkItem(todo)
}

function mapApiTodoToWorkItem(todo: ApiTodoItem): WorkItem {
  return {
    id: todo.id,
    workspaceId: todo.workspaceId,
    kind: "todo",
    title: todo.title,
    description: todo.description,
    status: todo.status,
    priority: mapPriority(todo.priority),
    category: todo.category ? { id: `category_${todo.category}`, name: todo.category } : undefined,
    type: { id: `type_${todo.type}`, name: todo.type },
    dueAt: todo.dueAt,
    links: todo.links,
    linkedDocIds: todo.linkedDocIds,
    sourceRawText: todo.sourceRawText,
    sourceSessionId: todo.sourceSessionId,
    sourceDocId: todo.sourceDocId,
    createdVia: todo.createdVia,
    createdAt: todo.createdAt,
    updatedAt: todo.updatedAt,
    completedAt: todo.completedAt,
    archivedAt: todo.archivedAt,
  }
}

function mapPriority(priority: TodoPriority): Priority {
  return {
    id: `priority_${priority}`,
    code: priority,
    name: PRIORITY_NAME[priority],
    rank: PRIORITY_RANK[priority],
    isDefault: priority === "P3",
  }
}
