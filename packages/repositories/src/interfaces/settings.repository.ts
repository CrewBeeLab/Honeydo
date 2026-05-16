import type { AdvisorSkill, PriorityConfig, TypeConfig } from "@planbee/shared";
import type { RepositoryWriteContext, WorkspaceScope } from "./common";

export interface AgentBehaviorConfig {
  dedupeThreshold: number;
  writeConfirmationRequired: true;
  deleteSecondConfirm: boolean;
}

export interface SettingsStateRecord {
  priorities: PriorityConfig[];
  types: TypeConfig[];
  agentBehavior: AgentBehaviorConfig;
  councilSkills: AdvisorSkill[];
}

export interface SettingsRepository {
  read(scope: WorkspaceScope): Promise<SettingsStateRecord>;
  replacePriorities(context: RepositoryWriteContext, priorities: PriorityConfig[]): Promise<PriorityConfig[]>;
  createType(context: RepositoryWriteContext, type: TypeConfig): Promise<TypeConfig>;
  updateType(context: RepositoryWriteContext, typeId: string, patch: Partial<TypeConfig>): Promise<TypeConfig>;
  deleteType(context: RepositoryWriteContext, typeId: string): Promise<TypeConfig>;
  updateAgentBehavior(context: RepositoryWriteContext, input: Partial<AgentBehaviorConfig>): Promise<AgentBehaviorConfig>;
  updateCouncilSkill(context: RepositoryWriteContext, skillId: string, enabled: boolean): Promise<AdvisorSkill>;
}
