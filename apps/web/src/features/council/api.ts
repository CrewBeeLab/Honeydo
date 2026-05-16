import type { AdvisorSkill } from "@planbee/shared"
import { apiClient } from "@/lib/api-client"
import type { CouncilMessage, CouncilSkill } from "./types"

interface CouncilMessageResponse {
  sessionId: string;
  skillId?: string;
  role: string;
  content: string;
}

export interface SendCouncilMessageInput {
  sessionId: string;
  skillId: string;
  message: string;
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

export async function sendCouncilMessage(input: SendCouncilMessageInput): Promise<CouncilMessage> {
  const response = await apiClient<CouncilMessageResponse>(`/council/sessions/${input.sessionId}/messages`, {
    method: "POST",
    body: JSON.stringify({ message: input.message, skillId: input.skillId }),
  })

  return {
    id: `council_${Date.now()}`,
    role: "council",
    skillId: response.skillId ?? input.skillId,
    content: response.content,
    createdAt: new Date().toISOString(),
  }
}
