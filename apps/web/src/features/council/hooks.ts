import { useQuery } from "@tanstack/react-query"
import { listCouncilSkills } from "./api"

export function useCouncilSessionQuery() {
  return useQuery({
    queryKey: ["council", "skills"],
    queryFn: listCouncilSkills,
  })
}
