import type { TodoItem, TodoStatus } from "@honeydo/shared";
import type { RepositoryListResult, RepositoryPage, RepositoryWriteContext, WorkspaceScope } from "./common";

export interface TodoListQuery extends WorkspaceScope, RepositoryPage {
  search?: string;
  status?: TodoStatus[];
  priority?: string[];
  type?: string[];
  includeArchived?: boolean;
}

export interface TodoRepository {
  list(query: TodoListQuery): Promise<RepositoryListResult<TodoItem>>;
  get(scope: WorkspaceScope, todoId: string): Promise<TodoItem | undefined>;
  create(context: RepositoryWriteContext, todo: TodoItem): Promise<TodoItem>;
  update(context: RepositoryWriteContext, todoId: string, patch: Partial<TodoItem>): Promise<TodoItem>;
  setStatus(context: RepositoryWriteContext, todoId: string, status: TodoStatus): Promise<TodoItem>;
  archive(context: RepositoryWriteContext, todoId: string): Promise<TodoItem>;
  linkDoc(context: RepositoryWriteContext, todoId: string, docId: string): Promise<TodoItem>;
  unlinkDoc(context: RepositoryWriteContext, todoId: string, docId: string): Promise<TodoItem>;
}
