import type { MarkdownDocument } from "@honeydo/shared";
import type { RepositoryListResult, RepositoryPage, RepositoryWriteContext, WorkspaceScope } from "./common";

export interface DocListQuery extends WorkspaceScope, RepositoryPage {
  search?: string;
  sourceType?: string[];
  linkedTodoId?: string;
}

export interface DocRepository {
  list(query: DocListQuery): Promise<RepositoryListResult<MarkdownDocument>>;
  get(scope: WorkspaceScope, docId: string): Promise<MarkdownDocument | undefined>;
  create(context: RepositoryWriteContext, doc: MarkdownDocument): Promise<MarkdownDocument>;
  update(context: RepositoryWriteContext, docId: string, patch: Partial<MarkdownDocument>): Promise<MarkdownDocument>;
  archive(context: RepositoryWriteContext, docId: string): Promise<MarkdownDocument>;
  linkTodo(context: RepositoryWriteContext, docId: string, todoId: string): Promise<MarkdownDocument>;
  unlinkTodo(context: RepositoryWriteContext, docId: string, todoId: string): Promise<MarkdownDocument>;
}
