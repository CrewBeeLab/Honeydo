import type { ChatMessage, ChatSession } from "@planbee/shared";
import type { RepositoryListResult, RepositoryPage, RepositoryWriteContext, WorkspaceScope } from "./common";

export interface ChatSessionQuery extends WorkspaceScope, RepositoryPage {
  mode?: string[];
}

export interface ChatMessageQuery extends WorkspaceScope, RepositoryPage {
  sessionId: string;
}

export interface ChatRepository {
  listSessions(query: ChatSessionQuery): Promise<RepositoryListResult<ChatSession>>;
  getSession(scope: WorkspaceScope, sessionId: string): Promise<ChatSession | undefined>;
  createSession(context: RepositoryWriteContext, session: ChatSession): Promise<ChatSession>;
  appendMessage(context: RepositoryWriteContext, message: ChatMessage): Promise<ChatMessage>;
  listMessages(query: ChatMessageQuery): Promise<RepositoryListResult<ChatMessage>>;
}
