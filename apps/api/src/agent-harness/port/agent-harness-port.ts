import type { AgentRunRecord } from "../../product-store/product-store";

export type AgentHarnessProvider = "waggle" | "mock";

export interface AgentPackageRef {
  id: "honeydo.todo-manager" | "honeydo.decision-council" | "honeydo.docs-assistant" | "honeydo.chat-assistant";
  version: string;
}

export interface ProductAgentSessionRef {
  productId: "honeydo";
  productSessionId: string;
  workspaceId: string;
  actorUserId: string;
  packageRef: AgentPackageRef;
  waggleSessionId: string;
}

export interface CreateAgentRunInput {
  productId: "honeydo";
  productSessionId: string;
  workspaceId: string;
  actorUserId: string;
  packageRef: AgentPackageRef;
  agentId?: string;
  input: Record<string, unknown>;
  context?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface CompleteAgentRunInput {
  agentRunId: string;
  eventType?: string;
  payload?: Record<string, unknown>;
}

export interface FailAgentRunInput {
  agentRunId: string;
  error: string;
  eventType?: string;
  payload?: Record<string, unknown>;
}

export interface CancelAgentRunInput {
  agentRunId: string;
  reason?: string;
}

export interface ProductAgentRunEvent {
  id: string;
  agentRunId: string;
  sequence: number;
  type: string;
  payload: Record<string, unknown>;
  visibility: "product" | "dev_console" | "internal";
  createdAt: string;
}

export interface ExplainPermissionInput {
  agentRunId: string;
  toolName: string;
  input?: Record<string, unknown>;
}

export interface PermissionExplanation {
  decision: "allow" | "ask" | "deny";
  reasons: string[];
  source: "local_contract" | "waggle_explain";
}

export interface AgentHarnessPort {
  getOrCreateSession(input: ProductAgentSessionRef): Promise<ProductAgentSessionRef>;
  createRun(input: CreateAgentRunInput): Promise<AgentRunRecord>;
  completeRun(input: CompleteAgentRunInput): Promise<AgentRunRecord | undefined>;
  failRun(input: FailAgentRunInput): Promise<AgentRunRecord | undefined>;
  cancelRun(input: CancelAgentRunInput): Promise<AgentRunRecord | undefined>;
  streamRunEvents(agentRunId: string): AsyncIterable<ProductAgentRunEvent>;
  explainPermission(input: ExplainPermissionInput): Promise<PermissionExplanation>;
}
