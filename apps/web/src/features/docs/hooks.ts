import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createDoc, deleteDoc, draftDocFromChat, linkDocToTodo, listDocs, unlinkDocFromTodo, updateDoc, type CreateDocRequest, type DraftDocFromChatRequest, type UpdateDocRequest } from "./api"

export function useDocsQuery(search?: string) {
  return useQuery({
    queryKey: ["docs", search?.trim() ?? ""],
    queryFn: () => listDocs(search),
  })
}

export function useCreateDocMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateDocRequest) => createDoc(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["docs"] }),
  })
}

export function useDraftDocFromChatMutation() {
  return useMutation({
    mutationFn: (input: DraftDocFromChatRequest) => draftDocFromChat(input),
  })
}

export function useUpdateDocMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateDocRequest) => updateDoc(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["docs"] }),
  })
}

export function useDeleteDocMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (docId: string) => deleteDoc(docId),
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
