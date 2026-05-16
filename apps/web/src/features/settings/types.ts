import type { AdvisorSkill, PriorityConfig, TypeConfig } from "@planbee/shared"

export interface AgentBehaviorSettings {
  dedupeThreshold: number;
  writeConfirmationRequired: true;
  deleteSecondConfirm: boolean;
}

export interface AgentBehaviorSettingsInput {
  dedupeThreshold?: number;
  writeConfirmationRequired?: boolean;
  deleteSecondConfirm?: boolean;
}

export interface SettingsState {
  priorities: PriorityConfig[];
  types: TypeConfig[];
  agentBehavior: AgentBehaviorSettings;
}

export type CouncilSkillSettings = AdvisorSkill
