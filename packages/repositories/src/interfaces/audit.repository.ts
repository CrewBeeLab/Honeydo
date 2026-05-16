import type { RepositoryListResult, RepositoryPage, RepositoryWriteContext, WorkspaceScope } from "./common";

export type AuditActorType = "user" | "agent" | "service";

export interface AuditLogRecord {
  id: string;
  workspaceId: string;
  actorType: AuditActorType;
  actorId?: string;
  eventType: string;
  resourceType?: string;
  resourceId?: string;
  requestId?: string;
  agentRunId?: string;
  toolCallId?: string;
  actionPlanId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuditLogQuery extends WorkspaceScope, RepositoryPage {
  eventType?: string[];
  actorType?: AuditActorType[];
  resourceType?: string[];
}

export interface AuditRepository {
  append(context: RepositoryWriteContext, event: AuditLogRecord): Promise<AuditLogRecord>;
  list(query: AuditLogQuery): Promise<RepositoryListResult<AuditLogRecord>>;
}
