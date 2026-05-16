import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createDoc, linkDocToTodo, listDocs, unlinkDocFromTodo, updateDoc, type CreateDocRequest, type UpdateDocRequest } from "./api"

export function useDocsQuery() {
  return useQuery({
    queryKey: ["docs"],
    queryFn: listDocs,
  })
}

export function useCreateDocMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateDocRequest) => createDoc(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["docs"] }),
  })
}

export function useUpdateDocMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateDocRequest) => updateDoc(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["docs"] }),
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
