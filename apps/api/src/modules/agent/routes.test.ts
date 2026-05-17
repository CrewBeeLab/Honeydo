import assert from "node:assert/strict";
import { createInMemoryProductStore } from "../../product-store/in-memory-product-store";
import { createReadOnlyTodoQueryResponse, extractTodoCandidatesFromMessage, isReadOnlyTodoQuery } from "./routes";

const store = createInMemoryProductStore();

const candidates = extractTodoCandidatesFromMessage(store, "整理客户会议纪要\n完成 PlanBee v0.2 框架搭建");

assert.equal(candidates.length, 2);
assert.equal(candidates[0].title, "整理客户会议纪要");
assert.equal(candidates[0].status, "pending");
assert.equal(candidates[1].status, "duplicate");
assert.equal(candidates[1].duplicateMatches?.[0]?.existingTodoId, "todo_seed_1");

assert.equal(isReadOnlyTodoQuery("有哪些 P1 待办？"), true);
assert.equal(isReadOnlyTodoQuery("帮我加一个 P1 待办"), false);

const queryResponse = createReadOnlyTodoQueryResponse(store, "有哪些 P1 待办？");
assert.ok(queryResponse);
assert.equal(queryResponse.todos.length, 1);
assert.equal(queryResponse.todos[0].id, "todo_seed_1");
assert.match(queryResponse.reply, /未生成 ActionPlan/);

console.log("agent routes extraction test passed");
