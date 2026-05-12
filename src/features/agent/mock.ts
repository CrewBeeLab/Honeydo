import type { AgentActionPlan, AgentChatMessage, ExtractionCandidate } from "./types"

export const mockCandidates: ExtractionCandidate[] = [
  {
    id: "cand_1",
    workspaceId: "ws_1",
    kind: "todo",
    title: "整理客户会议纪要并发送给张总",
    description: "整理客户会议纪要，补充行动项，并发送给张总确认。",
    priorityGuess: { id: "p1", code: "P1", name: "高优先级", rank: 1 },
    categoryGuess: { id: "cat_client", name: "客户项目" },
    typeGuess: { id: "type_write", name: "整理" },
    rawText: "会后需要整理客户会议纪要，并发给张总确认。",
    confidence: 0.91,
    status: "needs_review",
    createdAt: "2026-05-10T12:30:00+08:00",
  },
]

export const mockActionPlan: AgentActionPlan = {
  id: "plan_1",
  workspaceId: "ws_1",
  userId: "user_1",
  userMessage: "帮我把这段会议记录拆成待办",
  understandingText: "我理解你想从会议记录中提取需要跟进的待办和 idea。我会先生成候选项，并对每条候选执行查重，确认后再写入数据库。",
  summary: "从会议记录中生成 3 条待办和 1 条 idea，并进行查重。",
  riskLevel: "medium",
  requiresConfirmation: true,
  status: "pending_confirmation",
  actions: [
    { id: "action_1", type: "create_candidate", previewText: "生成候选待办：整理客户会议纪要", requiresReview: false },
    { id: "action_2", type: "check_duplicate", previewText: "对候选待办执行语义查重", requiresReview: true },
  ],
  createdAt: "2026-05-10T12:35:00+08:00",
}

export const mockAgentMessages: AgentChatMessage[] = [
  {
    id: "agent_message_1",
    role: "user",
    content: "帮我把这段会议记录整理成待办。并检查有没有重复。",
    createdAt: "2026-05-12T12:44:00+08:00",
  },
]
