import type { MarkdownDocument as ApiMarkdownDocument } from "@planbee/shared"
import { apiClient } from "@/lib/api-client"
import type { MarkdownDocument } from "./types"

export async function listDocs(): Promise<MarkdownDocument[]> {
  const response = await apiClient<{ items: ApiMarkdownDocument[]; total: number }>("/docs/")
  return response.items.map(mapApiDoc)
}

export async function linkDocToTodo(input: { docId: string; todoId: string }): Promise<MarkdownDocument> {
  const doc = await apiClient<ApiMarkdownDocument>(`/docs/${input.docId}/link-todo`, {
    method: "POST",
    body: JSON.stringify({ todoId: input.todoId }),
  })
  return mapApiDoc(doc)
}

export async function unlinkDocFromTodo(input: { docId: string; todoId: string }): Promise<MarkdownDocument> {
  const doc = await apiClient<ApiMarkdownDocument>(`/docs/${input.docId}/link-todo/${input.todoId}`, { method: "DELETE" })
  return mapApiDoc(doc)
}

function mapApiDoc(doc: ApiMarkdownDocument): MarkdownDocument {
  return {
    id: doc.id,
    title: doc.title,
    date: doc.updatedAt.slice(0, 10),
    source: formatSource(doc.sourceType),
    todosCount: doc.linkedTodoIds.length,
    tags: doc.tags,
    markdown: doc.content,
    linkedTodos: doc.linkedTodoIds.map((todoId) => ({ id: todoId, title: todoId })),
  }
}

function formatSource(sourceType: ApiMarkdownDocument["sourceType"]): string {
  switch (sourceType) {
    case "agent_chat":
      return "Agent Summary"
    case "decision_council":
      return "Decision Council"
    case "idea_note":
      return "Idea Note"
    case "manual":
      return "Manual"
  }
}
