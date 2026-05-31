import type { AdvisorSkill, PriorityConfig, TypeConfig } from "@honeydo/shared"
import { apiClient } from "@/lib/api-client"
import type { AgentBehaviorSettings, AgentBehaviorSettingsInput, CouncilSkillSettings, SettingsState } from "./types"

export async function readSettings(): Promise<SettingsState> {
  return apiClient<SettingsState>("/settings/")
}

export async function updateAgentBehavior(input: AgentBehaviorSettingsInput): Promise<AgentBehaviorSettings> {
  return apiClient<AgentBehaviorSettings>("/settings/agent-behavior", {
    method: "PATCH",
    body: JSON.stringify(input),
  })
}

export async function replacePriorities(priorities: PriorityConfig[]): Promise<PriorityConfig[]> {
  const response = await apiClient<{ items: PriorityConfig[] }>("/settings/priorities", {
    method: "PATCH",
    body: JSON.stringify({ priorities }),
  })
  return response.items
}

export async function createType(input: Pick<TypeConfig, "name"> & Partial<Pick<TypeConfig, "description" | "sortOrder">>): Promise<TypeConfig> {
  return apiClient<TypeConfig>("/settings/types", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function updateType(input: { typeId: string; body: Partial<TypeConfig> }): Promise<TypeConfig> {
  return apiClient<TypeConfig>(`/settings/types/${input.typeId}`, {
    method: "PATCH",
    body: JSON.stringify(input.body),
  })
}

export async function deleteType(typeId: string): Promise<TypeConfig> {
  return apiClient<TypeConfig>(`/settings/types/${typeId}`, { method: "DELETE" })
}

export async function listCouncilSkillSettings(): Promise<CouncilSkillSettings[]> {
  const response = await apiClient<{ items: CouncilSkillSettings[] }>("/settings/council-skills")
  return response.items
}

export type CouncilSkillInput = Pick<AdvisorSkill, "name"> & Partial<Pick<AdvisorSkill, "shortName" | "description" | "bestFor" | "style" | "disclaimer" | "enabled">>

export async function createCouncilSkill(input: CouncilSkillInput): Promise<CouncilSkillSettings> {
  return apiClient<CouncilSkillSettings>("/settings/council-skills", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function updateCouncilSkill(input: { skillId: string; body: Partial<CouncilSkillSettings> }): Promise<CouncilSkillSettings> {
  return apiClient<CouncilSkillSettings>(`/settings/council-skills/${input.skillId}`, {
    method: "PATCH",
    body: JSON.stringify(input.body),
  })
}

export async function deleteCouncilSkill(skillId: string): Promise<CouncilSkillSettings> {
  return apiClient<CouncilSkillSettings>(`/settings/council-skills/${skillId}`, { method: "DELETE" })
}
