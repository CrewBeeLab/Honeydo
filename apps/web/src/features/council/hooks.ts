import { useMutation, useQuery } from "@tanstack/react-query"
import { listCouncilSkills, sendCouncilMessage, type SendCouncilMessageInput } from "./api"

export function useCouncilSessionQuery() {
  return useQuery({
    queryKey: ["council", "skills"],
    queryFn: listCouncilSkills,
  })
}

export function useSendCouncilMessageMutation() {
  return useMutation({
    mutationFn: (input: SendCouncilMessageInput) => sendCouncilMessage(input),
  })
}
