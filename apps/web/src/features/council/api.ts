import type { AdvisorSkill } from "@planbee/shared"
import { apiClient } from "@/lib/api-client"
import type { CouncilSkill } from "./types"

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
