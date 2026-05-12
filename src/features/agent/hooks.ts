import { useQuery } from "@tanstack/react-query"
import { getAgentActionPlan, listDuplicateCandidates } from "./api"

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
