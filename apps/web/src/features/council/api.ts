import type { CouncilSkill } from "./types"
import { mockCouncilSkills } from "./mock"

export async function listCouncilSkills(): Promise<CouncilSkill[]> {
  return mockCouncilSkills
}
