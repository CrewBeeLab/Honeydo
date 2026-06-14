import type { TodoItem } from "@honeydo/shared";
import type { DedupeCandidateInput } from "./todo-dedupe-contract";

export const TODO_EMBEDDING_DIMENSIONS = 256;

export function buildTodoEmbeddingText(input: DedupeCandidateInput | TodoItem): string {
  const links = Array.isArray(input.links) ? input.links.flatMap((link) => [link.title, link.url]) : [];
  return [input.title, input.description, input.sourceRawText, input.type, input.priority, input.dueAt, ...links]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join("\n");
}

export function generateTodoEmbedding(input: DedupeCandidateInput | TodoItem): number[] {
  const text = normalizeSemanticText(buildTodoEmbeddingText(input));
  const vector = new Array<number>(TODO_EMBEDDING_DIMENSIONS).fill(0);
  const features = extractEmbeddingFeatures(text);
  for (const feature of features) {
    const index = positiveHash(feature) % TODO_EMBEDDING_DIMENSIONS;
    const sign = positiveHash(`sign:${feature}`) % 2 === 0 ? 1 : -1;
    vector[index] += sign * featureWeight(feature);
  }
  return normalizeVector(vector);
}

export function toPgVectorLiteral(vector: number[]): string {
  return `[${vector.map((value) => Number(value.toFixed(6))).join(",")}]`;
}

function normalizeSemanticText(value: string): string {
  return value
    .toLowerCase()
    .replace(/会议纪要|会议记录|会后记录|meeting notes?/gi, " meeting_notes ")
    .replace(/整理|总结|归纳|summari[sz]e|summary/gi, " summarize ")
    .replace(/发送|发给|同步|send|share/gi, " send ")
    .replace(/客户|客户方|customer|client/gi, " customer ")
    .replace(/确认|复核|review|check/gi, " review ")
    .replace(/开发|实现|build|implement|develop/gi, " implement ")
    .replace(/修复|bug|fix/gi, " fix ")
    .replace(/文档|markdown|document|docs?/gi, " document ")
    .replace(/决策|取舍|decision|strategy/gi, " decision ")
    .replace(/[\p{P}\p{S}\s]+/gu, " ")
    .trim();
}

function extractEmbeddingFeatures(text: string): string[] {
  if (!text) return [];
  const words = text.split(/\s+/).filter(Boolean);
  const compact = text.replace(/\s+/g, "");
  const features = [...words.map((word) => `word:${word}`), ...toNgrams(compact, 2).map((item) => `bi:${item}`), ...toNgrams(compact, 3).map((item) => `tri:${item}`)];
  for (let index = 0; index < words.length - 1; index += 1) features.push(`phrase:${words[index]}_${words[index + 1]}`);
  return features;
}

function toNgrams(value: string, size: number): string[] {
  if (value.length <= size) return value ? [value] : [];
  const ngrams: string[] = [];
  for (let index = 0; index <= value.length - size; index += 1) ngrams.push(value.slice(index, index + size));
  return ngrams;
}

function featureWeight(feature: string): number {
  if (feature.startsWith("phrase:")) return 1.4;
  if (feature.startsWith("word:")) return 1.2;
  if (feature.startsWith("tri:")) return 0.8;
  return 0.6;
}

function normalizeVector(vector: number[]): number[] {
  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (magnitude === 0) return vector;
  return vector.map((value) => value / magnitude);
}

function positiveHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
