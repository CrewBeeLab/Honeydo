export type ChatMode = "todo-agent" | "decision-skill" | "todo_manager" | "decision_council" | "doc_summarizer";
export type ChatRole = "user" | "agent" | "skill" | "system";
export type MessageType = "text" | "understanding" | "correction" | "clarification" | "candidate" | "duplicate" | "confirmation" | "execution_result" | "doc_preview" | "skill_response";

export interface ChatSession {
  id: string;
  workspaceId: string;
  mode: ChatMode;
  title: string;
  skillId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: ChatRole;
  content: string;
  messageType: MessageType;
  payload?: Record<string, unknown>;
  agentRunId?: string;
  createdAt: string;
}
