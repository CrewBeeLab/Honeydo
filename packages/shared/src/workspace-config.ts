import type { TodoPriority } from "./todo";

export interface PriorityConfig {
  code: TodoPriority;
  name: string;
  rank: number;
  isDefault?: boolean;
}

/** Todo type taxonomy entry for a workspace. */
export interface TypeConfig {
  id: string;
  name: string;
  sortOrder: number;
  description?: string;
}

export interface AgentBehaviorConfig {
  id: string;
  workspaceId: string;
  dedupeThreshold: number;
  writeConfirmationRequired: true;
  deleteSecondConfirm: boolean;
}
