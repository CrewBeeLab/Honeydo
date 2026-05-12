import { useQuery } from "@tanstack/react-query"
import { listDocs } from "./api"

export function useDocsQuery() {
  return useQuery({
    queryKey: ["docs"],
    queryFn: listDocs,
  })
}
