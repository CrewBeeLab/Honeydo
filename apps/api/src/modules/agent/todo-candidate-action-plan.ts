import type { AgentActionPlan, CreateActionPlanInput, DuplicateMatch, TodoCandidate } from "@honeydo/shared";
import { createActionPlan } from "../../domain/action-plan.service";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { extractTodoCandidatesFromMessageWithSemanticFallback } from "./todo-candidate-extraction";

export interface TodoCandidateActionPlanResponse {
  response: {
    sessionId: string;
    reply: string;
    cards: Array<{ type: string; payload: unknown }>;
    actionPlanId: string;
  };
  chatPayload: {
    candidates: TodoCandidate[];
    duplicateMatches: DuplicateMatch[];
    actionPlanId: string;
  };
}

export type CreateActionPlanForAgent = (input: CreateActionPlanInput) => Promise<AgentActionPlan>;

export async function createTodoCandidateActionPlanResponse(productStore: HoneydoProductStore, workspaceId: string, sessionId: string, sourceRawText: string, agentRunId?: string, userMessageId?: string, createActionPlanForAgent?: CreateActionPlanForAgent): Promise<TodoCandidateActionPlanResponse> {
  const candidates = await extractTodoCandidatesFromMessageWithSemanticFallback(productStore, workspaceId, sourceRawText);
  const creatableCandidates = candidates.filter((candidate) => (candidate.duplicateMatches?.length ?? 0) === 0);
  const duplicateMatches = candidates.flatMap((candidate) => candidate.duplicateMatches ?? []);
  const createPlan = createActionPlanForAgent ?? ((input: CreateActionPlanInput) => Promise.resolve(createActionPlan(productStore, input)));
  const plan = await createPlan({
    workspaceId,
    sessionId,
    agentRunId,
    userMessageId,
    userMessage: sourceRawText,
    understanding: "我会先从输入中提取候选 Todo，并检查是否与现有事项重复；确认前不会写入数据库。",
    summary: `识别出 ${candidates.length} 条候选待办，其中 ${duplicateMatches.length} 条存在疑似重复。`,
    riskLevel: duplicateMatches.length > 0 || candidates.length > 1 ? "medium" : "low",
    actions: creatableCandidates.map((candidate) => ({
      type: "create_todo",
      previewText: `新增：${candidate.title}`,
      payload: { title: candidate.title, description: candidate.description, priority: candidate.priority ?? "P3", type: candidate.type ?? "整理", dueAt: candidate.dueAt, sourceRawText: candidate.sourceRawText, sourceSessionId: sessionId },
    })),
  });

  return {
    response: {
      sessionId,
      reply: duplicateMatches.length > 0
        ? "我已准备好候选待办，并发现疑似重复项；确认执行只会创建未重复候选。"
        : "我已准备好候选待办；确认前不会写入数据库。",
      cards: [
        { type: "understanding", payload: { text: plan.understanding } },
        { type: "candidate_todo", payload: { candidates } },
        ...(duplicateMatches.length > 0 ? [{ type: "duplicate_check", payload: { matches: duplicateMatches } }] : []),
        { type: "action_plan", payload: plan },
      ],
      actionPlanId: plan.id,
    },
    chatPayload: { candidates, duplicateMatches, actionPlanId: plan.id },
  };
}
