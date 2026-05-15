import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { linkDocToTodo, listDocs, unlinkDocFromTodo } from "./api"

export function useDocsQuery() {
  return useQuery({
    queryKey: ["docs"],
    queryFn: listDocs,
  })
}

export function useLinkDocToTodoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { docId: string; todoId: string }) => linkDocToTodo(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["docs"] })
      queryClient.invalidateQueries({ queryKey: ["todos"] })
    },
  })
}

export function useUnlinkDocFromTodoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { docId: string; todoId: string }) => unlinkDocFromTodo(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["docs"] })
      queryClient.invalidateQueries({ queryKey: ["todos"] })
    },
  })
}
