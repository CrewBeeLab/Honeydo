import assert from "node:assert/strict";
import { findTodoDuplicateMatchesWithSemanticFallback } from "./dedupe.service";
import { generateTodoEmbedding, TODO_EMBEDDING_DIMENSIONS, toPgVectorLiteral } from "./embedding.service";
import { createInMemoryProductStore } from "../product-store/in-memory-product-store";

function cosine(left: number[], right: number[]): number {
  return left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0);
}

const meetingNotesEmbedding = generateTodoEmbedding({ title: "整理客户会议纪要" });
const normalizedMeetingNotesEmbedding = generateTodoEmbedding({ title: "总结客户会议记录" });

assert.equal(meetingNotesEmbedding.length, TODO_EMBEDDING_DIMENSIONS);
assert.equal(toPgVectorLiteral(meetingNotesEmbedding).startsWith("["), true);
assert.ok(cosine(meetingNotesEmbedding, normalizedMeetingNotesEmbedding) > 0.95, "normalized semantic synonyms should produce similar embeddings");

const semanticStore = createInMemoryProductStore();
semanticStore.findSemanticTodoDuplicates = async () => [
  {
    existingTodoId: "todo_semantic_1",
    existingTitle: "同步客户会议记录",
    similarity: 0.91,
    reason: "pgvector semantic match",
    matchedFields: ["semantic_embedding"],
    suggestedAction: "ask_user",
  },
];
const semanticMatches = await findTodoDuplicateMatchesWithSemanticFallback(semanticStore, { title: "发送客户会议纪要" }, { workspaceId: "default", threshold: 0.82 });
assert.equal(semanticMatches[0]?.existingTodoId, "todo_semantic_1");
assert.equal(semanticMatches[0]?.matchedFields.includes("semantic_embedding"), true);

const fallbackStore = createInMemoryProductStore();
fallbackStore.findSemanticTodoDuplicates = async () => {
  throw new Error("pgvector unavailable");
};
const fallbackMatches = await findTodoDuplicateMatchesWithSemanticFallback(fallbackStore, { title: "完成 Honeydo v0.2 框架搭建" }, { workspaceId: "default", threshold: 0.82 });
assert.equal(fallbackMatches[0]?.existingTodoId, "todo_seed_1", "lexical dedupe should remain available when semantic lookup fails");

console.log("embedding service test passed");
