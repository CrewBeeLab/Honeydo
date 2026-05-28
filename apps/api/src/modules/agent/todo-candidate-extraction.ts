import type { TodoCandidate } from "@planbee/shared";
import { findTodoDuplicateMatches, findTodoDuplicateMatchesWithSemanticFallback } from "../../domain/dedupe.service";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { readAgentBehaviorSettingsFromStore } from "../settings/settings-state";
import { extractTodoDueDate } from "./todo-message-parsers";

export function extractTodoCandidatesFromMessage(productStore: PlanBeeProductStore, workspaceIdOrText: string, maybeSourceRawText?: string): TodoCandidate[] {
  const workspaceId = maybeSourceRawText === undefined ? "default" : workspaceIdOrText;
  const sourceRawText = maybeSourceRawText ?? workspaceIdOrText;
  const { lines, titles } = extractCandidateTitles(sourceRawText);

  return titles.slice(0, 8).map((title, index) => {
    const dueAt = extractTodoDueDate(sourceRawText);
    const duplicateMatches = findTodoDuplicateMatches(productStore, { title, description: sourceRawText, sourceRawText, dueAt }, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    return buildTodoCandidate({ title, index, sourceRawText, lines, dueAt, duplicateMatches });
  });
}

export async function extractTodoCandidatesFromMessageWithSemanticFallback(productStore: PlanBeeProductStore, workspaceId: string, sourceRawText: string): Promise<TodoCandidate[]> {
  const { lines, titles } = extractCandidateTitles(sourceRawText);

  return Promise.all(titles.slice(0, 8).map(async (title, index) => {
    const dueAt = extractTodoDueDate(sourceRawText);
    const duplicateMatches = await findTodoDuplicateMatchesWithSemanticFallback(productStore, { title, description: sourceRawText, sourceRawText, dueAt }, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    return buildTodoCandidate({ title, index, sourceRawText, lines, dueAt, duplicateMatches });
  }));
}

function extractCandidateTitles(sourceRawText: string): { lines: string[]; titles: string[] } {
  const lines = sourceRawText
    .split(/\r?\n|[；;]/)
    .map((line) => line.replace(/^\s*[-*•\d.、]+\s*/, "").trim())
    .filter(Boolean);
  return { lines, titles: (lines.length > 1 ? lines : [sourceRawText]).map((line) => line.slice(0, 80)) };
}

function buildTodoCandidate(input: { title: string; index: number; sourceRawText: string; lines: string[]; dueAt?: string; duplicateMatches: TodoCandidate["duplicateMatches"] }): TodoCandidate {
  return {
    id: `${createTimestampedId("candidate")}_${input.index}`,
    title: input.title,
    description: input.sourceRawText,
    priority: "P3",
    type: "整理",
    dueAt: input.dueAt,
    sourceRawText: input.sourceRawText,
    confidence: input.lines.length > 1 ? 0.78 : 0.72,
    duplicateMatches: input.duplicateMatches,
    status: (input.duplicateMatches?.length ?? 0) > 0 ? "duplicate" : "pending",
  };
}
