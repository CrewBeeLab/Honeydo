export interface WorkspaceScope {
  workspaceId: string;
  actorUserId?: string;
}

export interface RepositoryPage {
  limit?: number;
  cursor?: string;
}

export interface RepositoryListResult<T> {
  items: T[];
  total: number;
  nextCursor?: string;
}

export interface RepositoryWriteContext extends WorkspaceScope {
  requestId?: string;
  agentRunId?: string;
  toolCallId?: string;
  actionPlanId?: string;
  idempotencyKey?: string;
}

export interface TimeStampedRecord {
  createdAt: string;
  updatedAt?: string;
}
