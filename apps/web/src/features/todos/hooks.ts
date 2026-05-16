import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { archiveTodo, completeTodo, createTodo, deleteTodo, listTodos, updateTodo, type CreateTodoRequest, type TodoListFilters, type UpdateTodoRequest } from "./api"

export function useTodosQuery(filters: TodoListFilters = {}) {
  return useQuery({
    queryKey: ["todos", filters],
    queryFn: () => listTodos(filters),
  })
}

export function useCreateTodoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTodoRequest) => createTodo(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })
}

export function useCompleteTodoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (todoId: string) => completeTodo(todoId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })
}

export function useUpdateTodoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateTodoRequest) => updateTodo(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })
}

export function useArchiveTodoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (todoId: string) => archiveTodo(todoId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })
}

export function useDeleteTodoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (todoId: string) => deleteTodo(todoId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })
}
