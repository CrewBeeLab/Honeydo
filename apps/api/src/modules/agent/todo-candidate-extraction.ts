import type { TodoCandidate } from "@honeydo/shared";
import { findTodoDuplicateMatches, findTodoDuplicateMatchesWithSemanticFallback, textSimilarity } from "../../domain/dedupe.service";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { readAgentBehaviorSettingsFromStore } from "../settings/settings-state";
import { extractTodoDueDate } from "./todo-message-parsers";

export function extractTodoCandidatesFromMessage(productStore: HoneydoProductStore, workspaceIdOrText: string, maybeSourceRawText?: string): TodoCandidate[] {
  const workspaceId = maybeSourceRawText === undefined ? "default" : workspaceIdOrText;
  const sourceRawText = maybeSourceRawText ?? workspaceIdOrText;
  const { lines, titles } = extractCandidateTitles(sourceRawText);

  return titles.slice(0, 8).map((title, index) => {
    const dueAt = extractTodoDueDate(sourceRawText);
    const referenceMatches = findTodoDuplicateMatches(productStore, { title, description: sourceRawText, sourceRawText, dueAt }, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    const duplicateMatches = judgeDuplicateMatchesForCandidate(title, referenceMatches);
    return buildTodoCandidate({ title, index, sourceRawText, lines, dueAt, duplicateMatches });
  });
}

export async function extractTodoCandidatesFromMessageWithSemanticFallback(productStore: HoneydoProductStore, workspaceId: string, sourceRawText: string): Promise<TodoCandidate[]> {
  const { lines, titles } = extractCandidateTitles(sourceRawText);

  return Promise.all(titles.slice(0, 8).map(async (title, index) => {
    const dueAt = extractTodoDueDate(sourceRawText);
    const referenceMatches = await findTodoDuplicateMatchesWithSemanticFallback(productStore, { title, description: sourceRawText, sourceRawText, dueAt }, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    const duplicateMatches = judgeDuplicateMatchesForCandidate(title, referenceMatches);
    return buildTodoCandidate({ title, index, sourceRawText, lines, dueAt, duplicateMatches });
  }));
}

export function judgeDuplicateMatchesForCandidate(candidateTitle: string, referenceMatches: NonNullable<TodoCandidate["duplicateMatches"]>): NonNullable<TodoCandidate["duplicateMatches"]> {
  return referenceMatches.flatMap((match) => {
    const judgement = judgeReferenceMatch(candidateTitle, match);
    if (judgement === "not_duplicate") return [];
    return [{
      ...match,
      reason: judgement === "duplicate"
        ? `Agent 判断为重复：${match.reason}`
        : `Agent 无法确定是否重复：${match.reason}`,
      suggestedAction: "ask_user" as const,
    }];
  });
}

function judgeReferenceMatch(candidateTitle: string, match: NonNullable<TodoCandidate["duplicateMatches"]>[number]): "duplicate" | "uncertain" | "not_duplicate" {
  const matchedFields = new Set(match.matchedFields ?? []);
  const existingTitle = match.existingTitle ?? "";
  const titleOverlap = textSimilarity(candidateTitle, existingTitle);
  const hasTitleEvidence = matchedFields.has("title") || titleOverlap >= 0.78;
  const semanticEvidenceCount = ["description", "object", "delivery", "source_context", "due_at"].filter((field) => matchedFields.has(field)).length;

  if (match.similarity >= 0.96 && (hasTitleEvidence || titleOverlap >= 0.55)) return "duplicate";
  if (match.similarity >= 0.9 && (hasTitleEvidence || semanticEvidenceCount >= 2)) return "duplicate";
  if (match.similarity >= 0.86 && hasTitleEvidence && semanticEvidenceCount >= 1) return "duplicate";
  if (match.similarity >= 0.82 && (hasTitleEvidence || semanticEvidenceCount >= 1)) return "uncertain";
  return "not_duplicate";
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
