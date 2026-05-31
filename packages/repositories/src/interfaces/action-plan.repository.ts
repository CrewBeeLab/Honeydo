import type { AgentActionPlan, AgentActionPlanStatus } from "@honeydo/shared";
import type { RepositoryListResult, RepositoryPage, RepositoryWriteContext, WorkspaceScope } from "./common";

export interface ActionPlanListQuery extends WorkspaceScope, RepositoryPage {
  sessionId?: string;
  agentRunId?: string;
  status?: AgentActionPlanStatus[];
}

export interface ActionPlanRepository {
  list(query: ActionPlanListQuery): Promise<RepositoryListResult<AgentActionPlan>>;
  get(scope: WorkspaceScope, planId: string): Promise<AgentActionPlan | undefined>;
  createPending(context: RepositoryWriteContext, plan: AgentActionPlan): Promise<AgentActionPlan>;
  update(context: RepositoryWriteContext, planId: string, patch: Partial<AgentActionPlan>): Promise<AgentActionPlan>;
  transition(context: RepositoryWriteContext, planId: string, from: AgentActionPlanStatus, to: AgentActionPlanStatus): Promise<AgentActionPlan>;
}
