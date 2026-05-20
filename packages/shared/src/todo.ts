export type TodoStatus = "active" | "in_progress" | "waiting" | "done" | "archived";
export type TodoPriority = "P1" | "P2" | "P3" | "P4";
export type TodoCreatedVia = "manual" | "agent" | "import" | "api";

export interface TodoLink {
  title: string;
  url: string;
}

export interface TodoItem {
  id: string;
  workspaceId: string;
  title: string;
  description?: string;
  status: TodoStatus;
  priority: TodoPriority;
  /** Workspace taxonomy id; see TypeConfig.id. */
  type: string;
  category?: string;
  dueAt?: string;
  links: TodoLink[];
  sourceRawText?: string;
  sourceSessionId?: string;
  sourceDocId?: string;
  createdVia: TodoCreatedVia;
  linkedDocIds: string[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  archivedAt?: string;
  deletedAt?: string;
}
