import { createActionPlan } from "../domain/action-plan.service";
import type { AgentActionPlan, CreateActionPlanInput, TodoItem } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { createTimestampedId } from "../shared/ids";

export function searchTodosForAgent(productStore: PlanBeeProductStore, input: { query?: string; limit?: number }): { items: TodoItem[] } {
  const query = input.query?.toLowerCase() ?? "";
  const limit = input.limit ?? 10;
  const items = Array.from(productStore.todos.values())
    .filter((todo) => !query || todo.title.toLowerCase().includes(query) || (todo.description ?? "").toLowerCase().includes(query))
    .slice(0, limit);
  return { items };
}

export function getTodoForAgent(productStore: PlanBeeProductStore, input: { todoId?: string }): TodoItem | undefined {
  return input.todoId ? productStore.todos.get(input.todoId) : undefined;
}

export function getAgentReadableTaxonomy(): Record<string, unknown> {
  return {
    priorities: ["P1", "P2", "P3", "P4"],
    types: ["整理", "开发", "沟通", "评审", "决策"],
    writeConfirmationRequired: true,
    dedupeRequiredBeforeCreate: true,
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

export function checkTodoDuplicatesForAgent(productStore: PlanBeeProductStore, input: { candidate?: { title?: string } }): Record<string, unknown> {
  const candidateTitle = input.candidate?.title?.toLowerCase() ?? "";
  const matches = Array.from(productStore.todos.values())
    .filter((todo) => candidateTitle && todo.title.toLowerCase() === candidateTitle)
    .map((todo) => ({
      existingTodoId: todo.id,
      existingTitle: todo.title,
      similarity: 0.95,
      reason: "标题完全一致，需用户确认是否重复。",
      matchedFields: ["title"],
      suggestedAction: "ask_user",
    }));
  return { matches };
}

export function createPendingActionPlanForAgent(productStore: PlanBeeProductStore, input: CreateActionPlanInput): AgentActionPlan {
  return createActionPlan(productStore, input);
}

export function draftDocumentFromAgentChat(input: { title?: string }): Record<string, unknown> {
  const title = input.title ?? "PlanBee Agent Summary";
  return { title, content: `# ${title}\n\n## 摘要\n\n待根据聊天内容补充。\n`, sourceType: "agent_chat" };
}

export function draftDecisionNoteFromCouncil(input: { title?: string }): Record<string, unknown> {
  const title = input.title ?? "Decision Note";
  return { title, content: `# ${title}\n\n## 决策问题\n\n## 关键判断\n\n## 风险\n\n## 后续建议\n`, sourceType: "decision_council" };
}

export function proposeTodoLinksForDocument(): { todoIds: string[] } {
  return { todoIds: [] };
}
