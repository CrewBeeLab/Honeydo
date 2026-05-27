import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createCouncilSession, getCouncilSession, listCouncilSessions, listCouncilSkills, sendCouncilMessage, type SendCouncilMessageInput } from "./api"

export function useCouncilSessionQuery() {
  return useQuery({
    queryKey: ["council", "skills"],
    queryFn: listCouncilSkills,
  })
}

export function useCouncilHistoryQuery(sessionId: string) {
  return useQuery({
    queryKey: ["council", "session", sessionId],
    queryFn: () => getCouncilSession(sessionId),
  })
}

export function useCouncilSessionsQuery() {
  return useQuery({
    queryKey: ["council", "sessions"],
    queryFn: listCouncilSessions,
  })
}

export function useCreateCouncilSessionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createCouncilSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["council", "sessions"] }),
  })
}

export function useSendCouncilMessageMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SendCouncilMessageInput) => sendCouncilMessage(input),
    onSuccess: (_result, input) => queryClient.invalidateQueries({ queryKey: ["council", "session", input.sessionId] }),
  })
}
