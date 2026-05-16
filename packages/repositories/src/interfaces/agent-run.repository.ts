import type { RepositoryListResult, RepositoryPage, RepositoryWriteContext, WorkspaceScope } from "./common";

export type AgentRunStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
export type AgentToolCallStatus = "started" | "completed" | "denied" | "failed";

export interface AgentRunRecord {
  id: string;
  workspaceId: string;
  sessionId: string;
  agentId: string;
  mode: string;
  status: AgentRunStatus;
  actorUserId: string;
  beeloopRunId?: string;
  input: Record<string, unknown>;
  context?: Record<string, unknown>;
  error?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface AgentRunEventRecord {
  id: string;
  workspaceId: string;
  agentRunId: string;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AgentToolCallRecord {
  id: string;
  workspaceId: string;
  agentRunId: string;
  toolName: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  status: AgentToolCallStatus;
  deniedReason?: string;
  idempotencyKey: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface AgentRunListQuery extends WorkspaceScope, RepositoryPage {
  sessionId?: string;
  status?: AgentRunStatus[];
}

export interface AgentRunRepository {
  list(query: AgentRunListQuery): Promise<RepositoryListResult<AgentRunRecord>>;
  get(scope: WorkspaceScope, agentRunId: string): Promise<AgentRunRecord | undefined>;
  create(context: RepositoryWriteContext, run: AgentRunRecord): Promise<AgentRunRecord>;
  updateStatus(context: RepositoryWriteContext, agentRunId: string, status: AgentRunStatus, patch?: Partial<AgentRunRecord>): Promise<AgentRunRecord>;
  appendEvent(context: RepositoryWriteContext, event: AgentRunEventRecord): Promise<AgentRunEventRecord>;
  recordToolCall(context: RepositoryWriteContext, call: AgentToolCallRecord): Promise<AgentToolCallRecord>;
}
