import type { ChatMessage, TodoCandidate } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/product-store";

export function buildAgentSessionReplayState(productStore: PlanBeeProductStore, sessionId: string, messages: ChatMessage[]): Record<string, unknown> {
  const latestPlan = Array.from(productStore.actionPlans.values())
    .filter((plan) => plan.sessionId === sessionId)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())[0];
  const latestCandidatePayload = [...messages].reverse().map((message) => message.payload).find((payload) => hasArrayPayload(payload, "candidates") || hasArrayPayload(payload, "duplicateMatches"));
  const candidates = getPayloadArray<TodoCandidate>(latestCandidatePayload, "candidates");
  const duplicates = getPayloadArray(latestCandidatePayload, "duplicateMatches");
  const latestDocPreview = [...messages].reverse().find((message) => message.messageType === "doc_preview" && message.payload)?.payload;
  const latestUnderstandingPrompt = [...messages].reverse().find((message) => message.messageType === "understanding" && message.payload && typeof message.payload.sourceRawText === "string")?.payload;
  const latestTargetSelection = [...messages].reverse().map((message) => findCardPayload(message.payload, "target_selection")).find(Boolean);
  const skippedDuplicates = getDedupeDecisionRecords(messages, latestPlan?.id).filter((decision) => decision.decision === "skip").map((decision) => ({
    candidateId: decision.candidateId,
    candidateTitle: decision.candidateTitle,
    existingTodoId: decision.existingTodoId ?? "unknown_existing_todo",
    existingTitle: decision.existingTitle,
    similarity: decision.similarity ?? 0,
    reason: decision.reason ?? "用户确认重复。",
    matchedFields: decision.matchedFields,
    suggestedAction: "ask_user" as const,
  }));
  const state: Record<string, unknown> = {};
  if (latestPlan?.status === "pending_confirmation") {
    state.actionPlan = latestPlan;
    state.candidates = candidates;
    state.duplicates = duplicates;
  }
  if (latestPlan?.status === "executed" || latestPlan?.status === "failed") {
    state.executionResult = { plan: latestPlan, skippedDuplicates };
  }
  if (latestDocPreview && typeof latestDocPreview.title === "string" && (typeof latestDocPreview.markdown === "string" || typeof latestDocPreview.content === "string")) {
    state.docPreview = { title: latestDocPreview.title, markdown: typeof latestDocPreview.markdown === "string" ? latestDocPreview.markdown : latestDocPreview.content };
  }
  if (!latestPlan && latestUnderstandingPrompt && typeof latestUnderstandingPrompt.sourceRawText === "string" && typeof latestUnderstandingPrompt.databaseImpact === "boolean") {
    state.understandingPrompt = { text: getStringPayload(latestUnderstandingPrompt, "text") ?? getLatestAgentUnderstandingText(messages), sourceRawText: latestUnderstandingPrompt.sourceRawText, nextAction: getStringPayload(latestUnderstandingPrompt, "nextAction"), databaseImpact: latestUnderstandingPrompt.databaseImpact };
  }
  if (latestTargetSelection && Array.isArray(latestTargetSelection.todos)) {
    state.targetSelection = { originalMessage: getStringPayload(latestTargetSelection, "originalMessage") ?? "", intentType: getStringPayload(latestTargetSelection, "intentType") ?? "update_todo", todos: latestTargetSelection.todos };
  }
  return state;
}

function getStringPayload(payload: Record<string, unknown>, key: string): string | undefined {
  const value = payload[key];
  return typeof value === "string" ? value : undefined;
}

function getLatestAgentUnderstandingText(messages: ChatMessage[]): string {
  return [...messages].reverse().find((message) => message.messageType === "understanding")?.content ?? "我会先说明理解，等待你确认后再继续分析。";
}

function hasArrayPayload(payload: unknown, key: string): boolean {
  return Boolean(payload && typeof payload === "object" && Array.isArray((payload as Record<string, unknown>)[key]));
}

function getPayloadArray<T = unknown>(payload: unknown, key: string): T[] {
  if (!payload || typeof payload !== "object") return [];
  const value = (payload as Record<string, unknown>)[key];
  return Array.isArray(value) ? value as T[] : [];
}

function findCardPayload(payload: unknown, type: string): Record<string, unknown> | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const cards = (payload as Record<string, unknown>).cards;
  if (!Array.isArray(cards)) return undefined;
  const card = cards.find((item) => item && typeof item === "object" && (item as Record<string, unknown>).type === type) as { payload?: unknown } | undefined;
  return card?.payload && typeof card.payload === "object" ? card.payload as Record<string, unknown> : undefined;
}

function getDedupeDecisionRecords(messages: ChatMessage[], actionPlanId: string | undefined): Array<{ candidateId?: string; candidateTitle: string; existingTodoId?: string; existingTitle?: string; similarity?: number; reason?: string; matchedFields?: string[]; decision: "skip" | "create_new" | "edit" }> {
  return messages.flatMap((message) => {
    if (message.messageType !== "duplicate" || !message.payload) return [];
    if (actionPlanId && message.payload.actionPlanId !== actionPlanId) return [];
    const decisions = message.payload.dedupeDecisions;
    return Array.isArray(decisions) ? decisions.filter(isDedupeDecisionRecord) : [];
  });
}

function isDedupeDecisionRecord(value: unknown): value is { candidateId?: string; candidateTitle: string; existingTodoId?: string; existingTitle?: string; similarity?: number; reason?: string; matchedFields?: string[]; decision: "skip" | "create_new" | "edit" } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.candidateTitle === "string" && (record.decision === "skip" || record.decision === "create_new" || record.decision === "edit");
}
