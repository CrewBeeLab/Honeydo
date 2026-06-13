import { createActionPlan } from "../domain/action-plan.service";
import type { AgentActionPlan, CreateActionPlanInput, TodoItem } from "@honeydo/shared";
import { findTodoDuplicateMatchesWithSemanticFallback, textSimilarity } from "../domain/dedupe.service";
import type { HoneydoProductStore } from "../product-store/product-store";
import { createTimestampedId } from "../shared/ids";
import { readAgentBehaviorSettingsFromStore, readSettingsStateFromStore } from "../modules/settings/settings-state";

export function searchTodosForAgent(productStore: HoneydoProductStore, input: { query?: string; limit?: number; workspaceId?: string }): { items: TodoItem[] } {
  const query = input.query?.toLowerCase() ?? "";
  const limit = input.limit ?? 10;
  const workspaceId = input.workspaceId ?? "default";
  const items = Array.from(productStore.todos.values())
    .filter((todo) => todo.workspaceId === workspaceId && !todo.deletedAt)
    .filter((todo) => !query || todo.title.toLowerCase().includes(query) || (todo.description ?? "").toLowerCase().includes(query))
    .slice(0, limit);
  return { items };
}

export function getTodoForAgent(productStore: HoneydoProductStore, input: { todoId?: string; workspaceId?: string }): TodoItem | undefined {
  const todo = input.todoId ? productStore.todos.get(input.todoId) : undefined;
  if (!todo || todo.workspaceId !== (input.workspaceId ?? "default")) return undefined;
  return todo;
}

export function getAgentReadableTaxonomy(productStore: HoneydoProductStore, workspaceId = "default"): Record<string, unknown> {
  const settings = readSettingsStateFromStore(productStore, workspaceId);
  return {
    priorities: settings.priorities,
    types: settings.types,
    writeConfirmationRequired: true,
    dedupeRequiredBeforeCreate: true,
    dedupeThreshold: settings.agentBehavior.dedupeThreshold,
  };
}

export function buildTodoCandidatesFromText(input: { sourceRawText?: string }): Record<string, unknown> {
  const sourceRawText = input.sourceRawText?.trim() ?? "";
  return {
    candidates: sourceRawText
      ? [
          {
            id: createTimestampedId("candidate"),
            title: sourceRawText.slice(0, 80),
            description: sourceRawText,
            priority: "P3",
            type: "整理",
            sourceRawText,
            confidence: 0.72,
            status: "pending",
          },
        ]
      : [],
  };
}

export async function checkTodoDuplicatesForAgent(productStore: HoneydoProductStore, input: { candidate?: { title?: string; description?: string; sourceRawText?: string; dueAt?: string; priority?: string; type?: string; links?: Array<{ title?: string; url?: string }> }; workspaceId?: string }): Promise<Record<string, unknown>> {
  const workspaceId = input.workspaceId ?? "default";
  const matches = await findTodoDuplicateMatchesWithSemanticFallback(productStore, input.candidate ?? {}, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
  return {
    referenceMatches: matches,
    matches,
    agentInstruction: "这些是向量/规则查重召回的参考相似项，不是最终重复结论。Honeydo Agent 必须综合标题、对象、交付物、时间和来源上下文判断 duplicate / not_duplicate / uncertain；只有判断重复或不确定时才展示重复提醒卡。",
  };
}

export function createPendingActionPlanForAgent(productStore: HoneydoProductStore, input: CreateActionPlanInput): AgentActionPlan {
  return createActionPlan(productStore, input);
}

export function draftDocumentFromAgentChat(input: { title?: string; transcript?: string; summary?: string }): Record<string, unknown> {
  const title = input.title ?? "Honeydo Agent Summary";
  const body = input.summary?.trim() || input.transcript?.trim() || "待根据聊天内容补充。";
  return { title, content: `# ${title}\n\n## 摘要\n\n${body}\n`, sourceType: "agent_chat" };
}

export function draftDecisionNoteFromCouncil(input: { title?: string; question?: string; transcript?: string; conclusion?: string }): Record<string, unknown> {
  const title = input.title ?? "Decision Note";
  return { title, content: `# ${title}\n\n## 决策问题\n\n${input.question?.trim() || "待补充决策问题。"}\n\n## 对话摘要\n\n${input.transcript?.trim() || "待补充对话摘要。"}\n\n## 关键判断\n\n${input.conclusion?.trim() || "待补充关键判断。"}\n\n## 风险\n\n- 待补充风险。\n\n## 后续建议\n\n- [ ] 明确下一步行动。\n`, sourceType: "decision_council" };
}

export function proposeTodoLinksForDocument(productStore: HoneydoProductStore, input: { title?: string; content?: string; limit?: number; workspaceId?: string }): { todoIds: string[] } {
  const documentText = [input.title, input.content].map((value) => value?.trim()).filter(Boolean).join("\n");
  if (!documentText) return { todoIds: [] };
  const limit = Math.max(1, Math.min(input.limit ?? 5, 20));
  const workspaceId = input.workspaceId ?? "default";
  const todoIds = Array.from(productStore.todos.values())
    .filter((todo) => todo.workspaceId === workspaceId && !todo.deletedAt && todo.status !== "archived")
    .map((todo) => ({ todoId: todo.id, score: textSimilarity(documentText, [todo.title, todo.description, todo.type].filter(Boolean).join("\n")) }))
    .filter((item) => item.score >= 0.2)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map((item) => item.todoId);
  return { todoIds };
}
