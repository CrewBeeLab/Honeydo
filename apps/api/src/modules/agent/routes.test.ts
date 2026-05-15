import assert from "node:assert/strict";
import { createInMemoryProductStore } from "../../product-store/in-memory-product-store";
import { extractTodoCandidatesFromMessage } from "./routes";

const store = createInMemoryProductStore();

const candidates = extractTodoCandidatesFromMessage(store, "整理客户会议纪要\n完成 PlanBee v0.2 框架搭建");

assert.equal(candidates.length, 2);
assert.equal(candidates[0].title, "整理客户会议纪要");
assert.equal(candidates[0].status, "pending");
assert.equal(candidates[1].status, "duplicate");
assert.equal(candidates[1].duplicateMatches?.[0]?.existingTodoId, "todo_seed_1");

console.log("agent routes extraction test passed");
