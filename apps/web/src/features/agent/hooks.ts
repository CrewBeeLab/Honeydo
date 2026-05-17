import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { cancelAgentActionPlan, confirmAgentActionPlan, getAgentSession, reviseAgentActionPlan, sendAgentMessage, type ReviseAgentActionPlanInput, type SendAgentMessageInput } from "./api"

export function useAgentSessionQuery(sessionId: string) {
  return useQuery({
    queryKey: ["agent", "session", sessionId],
    queryFn: () => getAgentSession(sessionId),
  })
}

export function useSendAgentMessageMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SendAgentMessageInput) => sendAgentMessage(input),
    onSuccess: (_result, input) => queryClient.invalidateQueries({ queryKey: ["agent", "session", input.sessionId] }),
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
