import type { MarkdownDocument as ApiMarkdownDocument } from "@honeydo/shared"
import { apiClient } from "@/lib/api-client"
import type { MarkdownDocument } from "./types"

type MarkdownDocumentSourceType = ApiMarkdownDocument["sourceType"]

export interface CreateDocRequest {
  title: string;
  content?: string;
  sourceType?: MarkdownDocumentSourceType;
  sourceSessionId?: string;
  linkedTodoIds?: string[];
  tags?: string[];
}

export interface UpdateDocRequest {
  docId: string;
  title?: string;
  content?: string;
  sourceType?: MarkdownDocumentSourceType;
  sourceSessionId?: string;
  linkedTodoIds?: string[];
  tags?: string[];
}

export interface DraftDocFromChatRequest {
  title?: string;
  content?: string;
  summary?: string;
  sourceType?: MarkdownDocumentSourceType;
}

export interface DraftDocFromChatResult {
  title: string;
  content: string;
  sourceType: MarkdownDocumentSourceType;
}

export async function listDocs(search?: string): Promise<MarkdownDocument[]> {
  const params = new URLSearchParams()
  if (search?.trim()) params.set("search", search.trim())
  const query = params.toString()
  const response = await apiClient<{ items: ApiMarkdownDocument[]; total: number }>(`/docs/${query ? `?${query}` : ""}`)
  return response.items.map(mapApiDoc)
}

export async function createDoc(input: CreateDocRequest): Promise<MarkdownDocument> {
  const doc = await apiClient<ApiMarkdownDocument>("/docs/", {
    method: "POST",
    body: JSON.stringify(input),
  })
  return mapApiDoc(doc)
}

export async function updateDoc(input: UpdateDocRequest): Promise<MarkdownDocument> {
  const { docId, ...body } = input
  const doc = await apiClient<ApiMarkdownDocument>(`/docs/${docId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  })
  return mapApiDoc(doc)
}

export async function draftDocFromChat(input: DraftDocFromChatRequest): Promise<DraftDocFromChatResult> {
  return apiClient<DraftDocFromChatResult>("/docs/from-chat/draft", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function deleteDoc(docId: string): Promise<MarkdownDocument> {
  const doc = await apiClient<ApiMarkdownDocument>(`/docs/${docId}`, { method: "DELETE" })
  return mapApiDoc(doc)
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
    sourceType: doc.sourceType,
    sourceSessionId: doc.sourceSessionId,
    todosCount: doc.linkedTodoIds.length,
    tags: doc.tags,
    updatedAt: doc.updatedAt,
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
