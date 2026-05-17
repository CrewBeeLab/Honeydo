import type { DuplicateMatch } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";

export interface DedupeCandidateInput {
  title?: string;
  description?: string;
  sourceRawText?: string;
}

export interface DedupeOptions {
  threshold?: number;
  includeArchived?: boolean;
  workspaceId?: string;
}

const DEFAULT_DEDUPE_THRESHOLD = 0.82;

export function findTodoDuplicateMatches(productStore: PlanBeeProductStore, candidate: DedupeCandidateInput, options: DedupeOptions = {}): DuplicateMatch[] {
  const title = candidate.title?.trim() ?? "";
  if (!title) return [];

  const threshold = clampSimilarity(options.threshold ?? DEFAULT_DEDUPE_THRESHOLD);
  const candidateText = joinSearchText(title, candidate.description, candidate.sourceRawText);

  return Array.from(productStore.todos.values())
    .filter((todo) => !options.workspaceId || todo.workspaceId === options.workspaceId)
    .filter((todo) => !todo.deletedAt && (options.includeArchived || todo.status !== "archived"))
    .map((todo) => {
      const titleScore = textSimilarity(title, todo.title);
      const contextScore = textSimilarity(candidateText, joinSearchText(todo.title, todo.description, todo.sourceRawText));
      const similarity = Math.max(titleScore, titleScore * 0.72 + contextScore * 0.28);
      return { todo, similarity };
    })
    .filter(({ similarity }) => similarity >= threshold)
    .sort((left, right) => right.similarity - left.similarity)
    .slice(0, 5)
    .map(({ todo, similarity }) => ({
      existingTodoId: todo.id,
      existingTitle: todo.title,
      similarity: roundSimilarity(similarity),
      reason: buildDuplicateReason(similarity),
      matchedFields: similarity >= 0.96 ? ["title"] : ["title", "description"],
      suggestedAction: "ask_user" as const,
    }));
}

export function textSimilarity(left: string, right: string): number {
  const normalizedLeft = normalizeText(left);
  const normalizedRight = normalizeText(right);
  if (!normalizedLeft || !normalizedRight) return 0;
  if (normalizedLeft === normalizedRight) return 0.98;
  if (normalizedLeft.includes(normalizedRight) || normalizedRight.includes(normalizedLeft)) {
    const shorter = Math.min(normalizedLeft.length, normalizedRight.length);
    const longer = Math.max(normalizedLeft.length, normalizedRight.length);
    return Math.max(0.84, shorter / longer);
  }

  const tokenScore = jaccard(tokenize(normalizedLeft), tokenize(normalizedRight));
  const ngramScore = jaccard(toCharacterNgrams(normalizedLeft), toCharacterNgrams(normalizedRight));
  return Math.max(tokenScore, ngramScore);
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]+/gu, " ")
    .trim();
}

function tokenize(value: string): string[] {
  return value.split(/\s+/).map((token) => token.trim()).filter(Boolean);
}

function toCharacterNgrams(value: string): string[] {
  const compact = value.replace(/\s+/g, "");
  if (compact.length <= 2) return compact ? [compact] : [];
  const ngrams: string[] = [];
  for (let index = 0; index < compact.length - 1; index += 1) {
    ngrams.push(compact.slice(index, index + 2));
  }
  return ngrams;
}

function jaccard(left: string[], right: string[]): number {
  if (left.length === 0 || right.length === 0) return 0;
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  const intersection = Array.from(leftSet).filter((item) => rightSet.has(item)).length;
  const union = new Set([...leftSet, ...rightSet]).size;
  return union > 0 ? intersection / union : 0;
}

function joinSearchText(...values: Array<string | undefined>): string {
  return values.map((value) => value?.trim()).filter(Boolean).join("\n");
}

function clampSimilarity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_DEDUPE_THRESHOLD;
  return Math.min(0.99, Math.max(0.1, value));
}

function roundSimilarity(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildDuplicateReason(similarity: number): string {
  if (similarity >= 0.96) return "标题高度一致，需用户确认是否重复。";
  if (similarity >= 0.86) return "标题和上下文高度相似，可能是同一交付物。";
  return "标题或描述存在明显重叠，建议人工确认是否重复。";
}
