import type { AdvisorSkill, ChatMessage as ApiChatMessage, ChatSession as ApiChatSession } from "@honeydo/shared"
import { apiClient } from "@/lib/api-client"
import type { CouncilMessage, CouncilSkill } from "./types"

interface CouncilMessageResponse {
  sessionId: string;
  skillId?: string;
  role: string;
  content: string;
}

interface CouncilSessionResponse extends ApiChatSession {
  messages: ApiChatMessage[];
}

export interface CouncilSessionHistory {
  id: string;
  activeSkillId?: string;
  messages: CouncilMessage[];
}

export interface SendCouncilMessageInput {
  sessionId: string;
  skillId: string;
  message: string;
}

export interface CouncilSessionSummary {
  id: string;
  title: string;
  updatedAt: string;
  activeSkillId?: string;
}

export async function listCouncilSkills(): Promise<CouncilSkill[]> {
  const response = await apiClient<{ items: AdvisorSkill[] }>("/council/skills")
  return response.items.map((skill) => ({
    id: skill.id,
    name: skill.name,
    shortName: skill.shortName,
    description: skill.description,
    style: skill.style,
    disclaimer: skill.disclaimer,
    avatar: "🎯",
  }))
}

export async function getCouncilSession(sessionId: string): Promise<CouncilSessionHistory> {
  const response = await apiClient<CouncilSessionResponse>(`/council/sessions/${sessionId}`)
  return {
    id: response.id,
    activeSkillId: response.skillId,
    messages: response.messages.map(mapApiChatMessageToCouncilMessage),
  }
}

export async function listCouncilSessions(): Promise<CouncilSessionSummary[]> {
  const response = await apiClient<{ items: ApiChatSession[] }>("/council/sessions")
  return response.items.map((session) => ({ id: session.id, title: session.title, updatedAt: session.updatedAt, activeSkillId: session.skillId }))
}

export async function createCouncilSession(): Promise<CouncilSessionSummary> {
  const session = await apiClient<ApiChatSession>("/council/sessions", { method: "POST" })
  return { id: session.id, title: session.title, updatedAt: session.updatedAt, activeSkillId: session.skillId }
}

export async function sendCouncilMessage(input: SendCouncilMessageInput): Promise<CouncilMessage> {
  const response = await apiClient<CouncilMessageResponse>(`/council/sessions/${input.sessionId}/messages`, {
    method: "POST",
    body: JSON.stringify({ message: input.message, skillId: input.skillId }),
  })

  return {
    id: `council_${Date.now()}`,
    role: response.role === "system" ? "system" : "council",
    skillId: response.skillId ?? input.skillId,
    content: response.content,
    createdAt: new Date().toISOString(),
  }
}

function mapApiChatMessageToCouncilMessage(message: ApiChatMessage): CouncilMessage {
  return {
    id: message.id,
    role: message.role === "user" || message.role === "system" ? message.role : "council",
    skillId: typeof message.payload?.skillId === "string" ? message.payload.skillId : undefined,
    content: message.content,
    createdAt: message.createdAt,
  }
}
