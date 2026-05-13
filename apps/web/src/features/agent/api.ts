import { mockActionPlan, mockCandidates } from "./mock"
import type { AgentActionPlan, ExtractionCandidate } from "./types"

export async function getAgentActionPlan(): Promise<AgentActionPlan> {
  return mockActionPlan
}

export async function listDuplicateCandidates(): Promise<ExtractionCandidate[]> {
  return mockCandidates
}
