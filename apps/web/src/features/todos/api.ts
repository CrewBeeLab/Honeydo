import { mockTodos } from "./mock"
import type { WorkItem } from "./types"

export async function listTodos(): Promise<WorkItem[]> {
  return mockTodos
}
