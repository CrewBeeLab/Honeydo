import type { ChatMessage, ChatSession } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { nowIso } from "../../shared/time";

export interface CreateChatSessionInput {
  workspaceId: string;
  mode: ChatSession["mode"];
  title: string;
  skillId?: string;
  id?: string;
  idPrefix?: string;
}

export function createChatSession(productStore: PlanBeeProductStore, input: CreateChatSessionInput): ChatSession {
  const now = nowIso();
  const session: ChatSession = {
    id: input.id ?? createTimestampedId(input.idPrefix ?? "session"),
    workspaceId: input.workspaceId,
    mode: input.mode,
    title: input.title,
    skillId: input.skillId,
    createdAt: now,
    updatedAt: now,
  };
  productStore.chatSessions.set(session.id, session);
  return session;
}

export interface EnsureChatSessionInput extends CreateChatSessionInput {
  id: string;
  updateSkillId?: boolean;
}

export function ensureChatSession(productStore: PlanBeeProductStore, input: EnsureChatSessionInput): ChatSession {
  const existing = productStore.chatSessions.get(input.id);
  if (existing && existing.workspaceId === input.workspaceId) {
    if (input.updateSkillId && input.skillId && existing.skillId !== input.skillId) {
      const updated = { ...existing, skillId: input.skillId, updatedAt: nowIso() };
      productStore.chatSessions.set(input.id, updated);
      return updated;
    }
    return existing;
  }
  return createChatSession(productStore, { ...input, id: input.id });
}

export function listChatSessionMessages(productStore: PlanBeeProductStore, sessionId: string): ChatMessage[] {
  return Array.from(productStore.chatMessages.values())
    .filter((message) => message.sessionId === sessionId)
    .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime());
}

export interface AppendChatMessageInput {
  sessionId: string;
  role: ChatMessage["role"];
  content: string;
  messageType: ChatMessage["messageType"];
  payload?: Record<string, unknown>;
  agentRunId?: string;
}

export function appendChatMessage(productStore: PlanBeeProductStore, input: AppendChatMessageInput): ChatMessage {
  const message: ChatMessage = {
    id: createTimestampedId("message"),
    sessionId: input.sessionId,
    role: input.role,
    content: input.content,
    messageType: input.messageType,
    payload: input.payload,
    agentRunId: input.agentRunId,
    createdAt: nowIso(),
  };
  productStore.chatMessages.set(message.id, message);
  const session = productStore.chatSessions.get(input.sessionId);
  if (session) productStore.chatSessions.set(input.sessionId, { ...session, updatedAt: message.createdAt });
  return message;
}
