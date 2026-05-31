import type { DuplicateMatch } from "@honeydo/shared";
import type { HoneydoProductStore } from "../product-store/product-store";

export interface DedupeCandidateInput {
  title?: string;
  description?: string;
  sourceRawText?: string;
  dueAt?: string;
  priority?: string;
  type?: string;
  links?: Array<{ title?: string; url?: string }>;
}

export interface DedupeOptions {
  threshold?: number;
  includeArchived?: boolean;
  workspaceId?: string;
}

const DEFAULT_DEDUPE_THRESHOLD = 0.82;
const TITLE_WEIGHT = 0.35;
const CONTEXT_WEIGHT = 0.2;
const OBJECT_WEIGHT = 0.15;
const DELIVERY_WEIGHT = 0.1;
const DUE_AT_WEIGHT = 0.1;
const TYPE_PRIORITY_WEIGHT = 0.1;
const SOURCE_WEIGHT = 0.05;
const LINK_WEIGHT = 0.05;

export function findTodoDuplicateMatches(productStore: HoneydoProductStore, candidate: DedupeCandidateInput, options: DedupeOptions = {}): DuplicateMatch[] {
  const title = candidate.title?.trim() ?? "";
  if (!title) return [];

  const threshold = clampSimilarity(options.threshold ?? DEFAULT_DEDUPE_THRESHOLD);
  const candidateText = joinSearchText(title, candidate.description, candidate.sourceRawText);

  return Array.from(productStore.todos.values())
    .filter((todo) => !options.workspaceId || todo.workspaceId === options.workspaceId)
    .filter((todo) => !todo.deletedAt && (options.includeArchived || todo.status !== "archived"))
    .map((todo) => {
      const score = scoreDuplicateCandidate(candidate, candidateText, todo);
      return { todo, ...score };
    })
    .filter(({ similarity }) => similarity >= threshold)
    .sort((left, right) => right.similarity - left.similarity)
    .slice(0, 5)
    .map(({ todo, similarity, matchedFields }) => ({
      existingTodoId: todo.id,
      existingTitle: todo.title,
      similarity: roundSimilarity(similarity),
      reason: buildDuplicateReason(similarity, matchedFields),
      matchedFields,
      suggestedAction: "ask_user" as const,
    }));
}

export async function findTodoDuplicateMatchesWithSemanticFallback(productStore: HoneydoProductStore, candidate: DedupeCandidateInput, options: DedupeOptions = {}): Promise<DuplicateMatch[]> {
  if (!productStore.findSemanticTodoDuplicates) return findTodoDuplicateMatches(productStore, candidate, options);

  try {
    const semanticMatches = await productStore.findSemanticTodoDuplicates(candidate, options);
    const lexicalMatches = findTodoDuplicateMatches(productStore, candidate, options);
    return mergeDuplicateMatches(semanticMatches, lexicalMatches, clampSimilarity(options.threshold ?? DEFAULT_DEDUPE_THRESHOLD));
  } catch {
    return findTodoDuplicateMatches(productStore, candidate, options);
  }
}

function mergeDuplicateMatches(primary: DuplicateMatch[], fallback: DuplicateMatch[], threshold: number): DuplicateMatch[] {
  const merged = new Map<string, DuplicateMatch>();
  for (const match of [...fallback, ...primary]) {
    const current = merged.get(match.existingTodoId);
    if (!current || match.similarity > current.similarity) {
      merged.set(match.existingTodoId, {
        ...match,
        similarity: roundSimilarity(match.similarity),
        matchedFields: Array.from(new Set([...(current?.matchedFields ?? []), ...(match.matchedFields ?? [])])),
      });
    }
  }
  return Array.from(merged.values())
    .filter((match) => match.similarity >= threshold)
    .sort((left, right) => right.similarity - left.similarity)
    .slice(0, 5);
}

function scoreDuplicateCandidate(candidate: DedupeCandidateInput, candidateText: string, todo: { title: string; description?: string; sourceRawText?: string; type?: string; priority?: string; dueAt?: string; links?: Array<{ title: string; url: string }> }): { similarity: number; matchedFields: string[] } {
  const todoText = joinSearchText(todo.title, todo.description, todo.sourceRawText);
  const titleScore = textSimilarity(candidate.title ?? "", todo.title);
  const contextScore = textSimilarity(candidateText, todoText);
  const objectScore = textSimilarity(extractObjectText(candidateText), extractObjectText(todoText));
  const deliveryScore = textSimilarity(extractDeliveryText(candidateText), extractDeliveryText(todoText));
  const dueAtScore = inferDueAtScore(candidate.dueAt, todo.dueAt);
  const typePriorityScore = inferTypePriorityScore(candidate, candidateText, todo);
  const sourceScore = textSimilarity(candidate.sourceRawText ?? "", todo.sourceRawText ?? "");
  const linkScore = Math.max(inferLinkScore(candidateText, todo.links ?? []), inferCandidateLinkScore(candidate.links ?? [], todo.links ?? []));

  const weighted = titleScore * TITLE_WEIGHT
    + contextScore * CONTEXT_WEIGHT
    + objectScore * OBJECT_WEIGHT
    + deliveryScore * DELIVERY_WEIGHT
    + dueAtScore * DUE_AT_WEIGHT
    + typePriorityScore * TYPE_PRIORITY_WEIGHT
    + sourceScore * SOURCE_WEIGHT
    + linkScore * LINK_WEIGHT;
  const similarity = Math.max(titleScore, titleScore * 0.68 + contextScore * 0.22 + objectScore * 0.1, weighted);
  const matchedFields = [
    titleScore >= 0.78 ? "title" : undefined,
    contextScore >= 0.72 ? "description" : undefined,
    objectScore >= 0.72 ? "object" : undefined,
    deliveryScore >= 0.72 ? "delivery" : undefined,
    dueAtScore >= 0.9 ? "due_at" : undefined,
    typePriorityScore >= 0.7 ? "type_priority" : undefined,
    sourceScore >= 0.72 ? "source_context" : undefined,
    linkScore >= 0.7 ? "links" : undefined,
  ].filter((field): field is string => Boolean(field));
  return { similarity, matchedFields: matchedFields.length > 0 ? matchedFields : ["semantic_overlap"] };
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

function inferTypePriorityScore(candidate: DedupeCandidateInput, candidateText: string, todo: { type?: string; priority?: string }): number {
  let score = 0;
  if (todo.type && ((candidate.type && normalizeText(candidate.type) === normalizeText(todo.type)) || normalizeText(candidateText).includes(normalizeText(todo.type)))) score += 0.5;
  if (todo.priority && ((candidate.priority && candidate.priority.toLowerCase() === todo.priority.toLowerCase()) || candidateText.toLowerCase().includes(todo.priority.toLowerCase()))) score += 0.5;
  return score;
}

function inferDueAtScore(candidateDueAt: string | undefined, todoDueAt: string | undefined): number {
  if (!candidateDueAt || !todoDueAt) return 0;
  const candidateDate = candidateDueAt.slice(0, 10);
  const todoDate = todoDueAt.slice(0, 10);
  return candidateDate && candidateDate === todoDate ? 1 : 0;
}

function inferLinkScore(candidateText: string, links: Array<{ title: string; url: string }>): number {
  if (links.length === 0) return 0;
  const linkText = joinSearchText(...links.flatMap((link) => [link.title, link.url]));
  return textSimilarity(candidateText, linkText);
}

function inferCandidateLinkScore(candidateLinks: Array<{ title?: string; url?: string }>, todoLinks: Array<{ title: string; url: string }>): number {
  if (candidateLinks.length === 0 || todoLinks.length === 0) return 0;
  const candidateText = joinSearchText(...candidateLinks.flatMap((link) => [link.title, link.url]));
  const todoText = joinSearchText(...todoLinks.flatMap((link) => [link.title, link.url]));
  return textSimilarity(candidateText, todoText);
}

function extractObjectText(value: string): string {
  return extractDeliveryText(value)
    .replace(/(整理|总结|发送|同步|确认|完成|开发|修复|更新|review|复核|写|做|处理)/gi, " ")
    .trim();
}

function extractDeliveryText(value: string): string {
  return value
    .replace(/(请|帮我|需要|todo|待办|任务|事项|新增|创建|整理成待办)/gi, " ")
    .replace(/(明天|今天|周一|周二|周三|周四|周五|周六|周日|下周|本周|月底|上午|下午|晚上)/g, " ")
    .trim();
}

function buildDuplicateReason(similarity: number, matchedFields: string[]): string {
  const fields = matchedFields.join("、");
  if (similarity >= 0.96) return `标题/语义高度一致（${fields}），需用户确认是否重复。`;
  if (similarity >= 0.86) return `候选和已有 Todo 在${fields}上高度相似，可能是同一交付物。`;
  return `候选和已有 Todo 在${fields}上存在明显重叠，建议人工确认是否重复。`;
}
