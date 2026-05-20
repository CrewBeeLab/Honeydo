export type MarkdownDocumentSourceType = "agent_chat" | "decision_council" | "manual" | "idea_note";

export interface MarkdownDocument {
  id: string;
  workspaceId: string;
  title: string;
  content: string;
  sourceType: MarkdownDocumentSourceType;
  sourceSessionId?: string;
  linkedTodoIds: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
