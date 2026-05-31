import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { PriorityConfig, TypeConfig } from "@honeydo/shared"
import {
  createCouncilSkill,
  createType,
  deleteCouncilSkill,
  deleteType,
  listCouncilSkillSettings,
  readSettings,
  replacePriorities,
  updateAgentBehavior,
  updateCouncilSkill,
  updateType,
} from "./api"
import type { AgentBehaviorSettingsInput, CouncilSkillSettings } from "./types"
import type { CouncilSkillInput } from "./api"

export function useSettingsQuery() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: readSettings,
  })
}

export function useCouncilSkillSettingsQuery() {
  return useQuery({
    queryKey: ["settings", "council-skills"],
    queryFn: listCouncilSkillSettings,
  })
}

export function useUpdateAgentBehaviorMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AgentBehaviorSettingsInput) => updateAgentBehavior(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  })
}

export function useReplacePrioritiesMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (priorities: PriorityConfig[]) => replacePriorities(priorities),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  })
}

export function useCreateTypeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Pick<TypeConfig, "name"> & Partial<Pick<TypeConfig, "description" | "sortOrder">>) => createType(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  })
}

export function useUpdateTypeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { typeId: string; body: Partial<TypeConfig> }) => updateType(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  })
}

export function useDeleteTypeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (typeId: string) => deleteType(typeId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  })
}

export function useUpdateCouncilSkillMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { skillId: string; body: Partial<CouncilSkillSettings> }) => updateCouncilSkill(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "council-skills"] })
      queryClient.invalidateQueries({ queryKey: ["council", "skills"] })
    },
  })
}

export function useCreateCouncilSkillMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CouncilSkillInput) => createCouncilSkill(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "council-skills"] })
      queryClient.invalidateQueries({ queryKey: ["council", "skills"] })
    },
  })
}

export function useDeleteCouncilSkillMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (skillId: string) => deleteCouncilSkill(skillId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "council-skills"] })
      queryClient.invalidateQueries({ queryKey: ["council", "skills"] })
    },
  })
}
