import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { cancelAgentActionPlan, confirmAgentActionPlan, getAgentActionPlan, listDuplicateCandidates, reviseAgentActionPlan, sendAgentMessage, type ReviseAgentActionPlanInput, type SendAgentMessageInput } from "./api"

export function useAgentSessionQuery() {
  return useQuery({
    queryKey: ["agent", "session"],
    queryFn: getAgentActionPlan,
  })
}

export function useDuplicateCandidatesQuery() {
  return useQuery({
    queryKey: ["agent", "duplicates"],
    queryFn: listDuplicateCandidates,
  })
}

export function useSendAgentMessageMutation() {
  return useMutation({
    mutationFn: (input: SendAgentMessageInput) => sendAgentMessage(input),
  })
}

export function useConfirmAgentActionPlanMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (planId: string) => confirmAgentActionPlan(planId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })
}

export function useCancelAgentActionPlanMutation() {
  return useMutation({
    mutationFn: (planId: string) => cancelAgentActionPlan(planId),
  })
}

export function useReviseAgentActionPlanMutation() {
  return useMutation({
    mutationFn: (input: ReviseAgentActionPlanInput) => reviseAgentActionPlan(input),
  })
}
