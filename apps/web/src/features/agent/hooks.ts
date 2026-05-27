import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ApiClientError } from "@/lib/api-client"
import { cancelAgentActionPlan, confirmAgentActionPlan, createAgentSession, getAgentSession, listAgentSessions, reviseAgentActionPlan, sendAgentMessage, type ReviseAgentActionPlanInput, type SendAgentMessageInput } from "./api"

export function useAgentSessionsQuery() {
  return useQuery({
    queryKey: ["agent", "sessions"],
    queryFn: listAgentSessions,
  })
}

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
    retry: shouldRetryTransientAgentError,
    onSuccess: (_result, input) => queryClient.invalidateQueries({ queryKey: ["agent", "session", input.sessionId] }),
  })
}

export function useConfirmAgentActionPlanMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (planId: string) => confirmAgentActionPlan(planId),
    retry: shouldRetryTransientAgentError,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })
}

export function useCreateAgentSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createAgentSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agent", "sessions"] }),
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
    retry: shouldRetryTransientAgentError,
  })
}

function shouldRetryTransientAgentError(failureCount: number, error: Error): boolean {
  if (failureCount >= 1) return false
  if (error instanceof ApiClientError) return error.status === undefined || error.status >= 500 || error.status === 429
  return true
}
