import assert from "node:assert/strict";
import { createActionPlan } from "../domain/action-plan.service";
import { createInMemoryProductStore } from "../product-store/in-memory-product-store";

process.env.NODE_ENV = "test";

const { buildApp } = await import("../main");
const store = createInMemoryProductStore();
const app = buildApp(store);
await app.ready();

const todosResponse = await app.inject({ method: "GET", url: "/api/v1/todos/" });
assert.equal(todosResponse.statusCode, 200);
assert.equal(todosResponse.json<{ total: number }>().total, 1);

const invalidTodoResponse = await app.inject({ method: "POST", url: "/api/v1/todos/", payload: { title: "" } });
assert.equal(invalidTodoResponse.statusCode, 400);

const createTodoResponse = await app.inject({
  method: "POST",
  url: "/api/v1/todos/",
  payload: { title: "Route smoke Todo", priority: "P2", type: "整理" },
});
assert.equal(createTodoResponse.statusCode, 201);
const createdTodo = createTodoResponse.json<{ id: string; priority: string }>();
assert.equal(createdTodo.priority, "P2");
assert.equal(Array.from(store.auditLogs.values()).some((event) => event.eventType === "todo_created" && event.targetId === createdTodo.id), true, "Todo writes should append audit logs");

const patchTodoResponse = await app.inject({
  method: "PATCH",
  url: `/api/v1/todos/${createdTodo.id}`,
  payload: { priority: "P1", status: "waiting", links: [{ title: "Spec", url: "https://example.com/spec" }] },
});
assert.equal(patchTodoResponse.statusCode, 200);
assert.equal(patchTodoResponse.json<{ priority: string; status: string }>().status, "waiting");
assert.equal(patchTodoResponse.json<{ links: Array<{ title: string; url: string }> }>().links[0]?.title, "Spec");

const pagedTodosResponse = await app.inject({ method: "GET", url: "/api/v1/todos/?limit=1&sort=createdAt&order=asc" });
assert.equal(pagedTodosResponse.statusCode, 200);
assert.equal(pagedTodosResponse.json<{ items: unknown[]; nextCursor?: string }>().items.length, 1);
assert.equal(typeof pagedTodosResponse.json<{ nextCursor?: string }>().nextCursor, "string", "Todo pagination should return a cursor when more rows exist");

const otherWorkspaceTodosResponse = await app.inject({ method: "GET", url: "/api/v1/todos/", headers: { "x-workspace-id": "other" } });
assert.equal(otherWorkspaceTodosResponse.statusCode, 200);
assert.equal(otherWorkspaceTodosResponse.json<{ total: number }>().total, 0, "Todos should be isolated by workspace header");

const dedupeResponse = await app.inject({
  method: "POST",
  url: "/api/v1/dedupe/check",
  payload: { candidate: { title: "Route smoke Todo" } },
});
assert.equal(dedupeResponse.statusCode, 200);
assert.equal(dedupeResponse.json<{ matches: unknown[] }>().matches.length, 1);
assert.equal(dedupeResponse.json<{ matches: Array<{ matchedFields?: string[] }> }>().matches[0]?.matchedFields?.includes("title"), true, "dedupe response should expose rule matched fields");

const createDocResponse = await app.inject({
  method: "POST",
  url: "/api/v1/docs/",
  payload: { title: "Route smoke Doc", content: "# Route smoke Doc", sourceType: "manual" },
});
assert.equal(createDocResponse.statusCode, 201);
const createdDoc = createDocResponse.json<{ id: string; linkedTodoIds: string[] }>();
assert.deepEqual(createdDoc.linkedTodoIds, []);

const searchedDocsResponse = await app.inject({ method: "GET", url: "/api/v1/docs/?search=Route%20smoke&limit=1" });
assert.equal(searchedDocsResponse.statusCode, 200);
assert.equal(searchedDocsResponse.json<{ items: unknown[]; total: number }>().items.length, 1, "Docs API should support search and pagination");

const linkDocResponse = await app.inject({
  method: "POST",
  url: `/api/v1/docs/${createdDoc.id}/link-todo`,
  payload: { todoId: createdTodo.id },
});
assert.equal(linkDocResponse.statusCode, 200);
assert.equal(linkDocResponse.json<{ linkedTodoIds: string[] }>().linkedTodoIds.length, 1);
assert.equal(store.todos.get(createdTodo.id)?.linkedDocIds.includes(createdDoc.id), true);

const unlinkDocResponse = await app.inject({ method: "DELETE", url: `/api/v1/docs/${createdDoc.id}/link-todo/${createdTodo.id}` });
assert.equal(unlinkDocResponse.statusCode, 200);
assert.equal(unlinkDocResponse.json<{ linkedTodoIds: string[] }>().linkedTodoIds.length, 0);

const linkTodoDocResponse = await app.inject({
  method: "POST",
  url: `/api/v1/todos/${createdTodo.id}/link-doc`,
  payload: { docId: createdDoc.id },
});
assert.equal(linkTodoDocResponse.statusCode, 200);
assert.equal(linkTodoDocResponse.json<{ linkedDocIds: string[] }>().linkedDocIds.includes(createdDoc.id), true);
assert.equal(store.docs.get(createdDoc.id)?.linkedTodoIds.includes(createdTodo.id), true);

const unlinkTodoDocResponse = await app.inject({ method: "DELETE", url: `/api/v1/todos/${createdTodo.id}/link-doc/${createdDoc.id}` });
assert.equal(unlinkTodoDocResponse.statusCode, 200);
assert.equal(unlinkTodoDocResponse.json<{ linkedDocIds: string[] }>().linkedDocIds.includes(createdDoc.id), false);
assert.equal(store.docs.get(createdDoc.id)?.linkedTodoIds.includes(createdTodo.id), false);

const fromChatResponse = await app.inject({
  method: "POST",
  url: "/api/v1/docs/from-chat",
  payload: { title: "Decision Note", sourceType: "decision_council", content: "# Decision Note" },
});
assert.equal(fromChatResponse.statusCode, 201);
assert.equal(fromChatResponse.json<{ sourceType: string }>().sourceType, "decision_council");

const settingsResponse = await app.inject({ method: "GET", url: "/api/v1/settings/" });
assert.equal(settingsResponse.statusCode, 200);
assert.equal(settingsResponse.json<{ priorities: unknown[]; types: unknown[] }>().priorities.length, 4);

const inUseTypeDeleteResponse = await app.inject({ method: "DELETE", url: "/api/v1/settings/types/type整理" });
assert.equal(inUseTypeDeleteResponse.statusCode, 409);

const behaviorResponse = await app.inject({
  method: "PATCH",
  url: "/api/v1/settings/agent-behavior",
  payload: { dedupeThreshold: 0.5, writeConfirmationRequired: false },
});
assert.equal(behaviorResponse.statusCode, 200);
assert.equal(behaviorResponse.json<{ dedupeThreshold: number; writeConfirmationRequired: boolean; deleteSecondConfirm: boolean }>().dedupeThreshold, 0.6);
assert.equal(behaviorResponse.json<{ dedupeThreshold: number; writeConfirmationRequired: boolean; deleteSecondConfirm: boolean }>().writeConfirmationRequired, true);
assert.equal(behaviorResponse.json<{ dedupeThreshold: number; writeConfirmationRequired: boolean; deleteSecondConfirm: boolean }>().deleteSecondConfirm, true);

const persistedSettingsResponse = await app.inject({ method: "GET", url: "/api/v1/settings/agent-behavior" });
assert.equal(persistedSettingsResponse.json<{ dedupeThreshold: number }>().dedupeThreshold, 0.6, "settings routes should read agent behavior from ProductStore");

const revisePlan = createActionPlan(store, {
  workspaceId: "default",
  sessionId: "route_dedupe_feedback_test",
  userMessage: "记录重复处理反馈",
  understanding: "用户确认一个候选重复。",
  summary: "记录重复反馈",
  riskLevel: "low",
  actions: [],
});
const reviseResponse = await app.inject({
  method: "POST",
  url: `/api/v1/agent/action-plans/${revisePlan.id}/revise`,
  payload: {
    dedupeDecisions: [
      { id: "dedupe_decision_route_1", candidateId: "candidate_1", candidateTitle: "Route smoke Todo", existingTodoId: createdTodo.id, existingTitle: "Route smoke Todo", similarity: 0.94, reason: "标题一致", matchedFields: ["title"], decision: "skip", actionPlanId: revisePlan.id, decidedAt: new Date().toISOString() },
    ],
  },
});
assert.equal(reviseResponse.statusCode, 200);
assert.equal(store.dedupeFeedback.get("dedupe_decision_route_1")?.userDecision, "skip", "Dedupe decisions should be persisted as feedback records");

const agentDocPreviewResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/agent_doc_preview_test/messages",
  payload: { message: "请总结这段 Agent 对话并生成 Markdown 文档" },
});
assert.equal(agentDocPreviewResponse.statusCode, 200);
assert.equal(agentDocPreviewResponse.json<{ cards: Array<{ type: string }> }>().cards.some((card) => card.type === "doc_preview"), true, "Agent summary intent should return a doc_preview card");

const councilSkillsResponse = await app.inject({ method: "GET", url: "/api/v1/council/skills" });
assert.equal(councilSkillsResponse.statusCode, 200);
assert.equal(councilSkillsResponse.json<{ items: unknown[] }>().items.length, 5);

const createSkillResponse = await app.inject({
  method: "POST",
  url: "/api/v1/settings/council-skills",
  payload: {
    name: "自定义策略顾问",
    shortName: "Strategy",
    description: "用户自定义 Skill。",
    bestFor: ["战略", "取舍"],
    style: "先明确目标，再分析风险。",
    disclaimer: "这是用户自定义的 AI 决策辅助 Skill。",
    enabled: true,
  },
});
assert.equal(createSkillResponse.statusCode, 201);
const createdSkill = createSkillResponse.json<{ id: string; name: string; bestFor: string[] }>();
assert.equal(createdSkill.name, "自定义策略顾问");
assert.deepEqual(createdSkill.bestFor, ["战略", "取舍"]);

const updateSkillResponse = await app.inject({
  method: "PATCH",
  url: `/api/v1/settings/council-skills/${createdSkill.id}`,
  payload: { name: "自定义增长顾问", enabled: false },
});
assert.equal(updateSkillResponse.statusCode, 200);
assert.equal(updateSkillResponse.json<{ name: string; enabled: boolean }>().name, "自定义增长顾问");
assert.equal(updateSkillResponse.json<{ name: string; enabled: boolean }>().enabled, false);

const enabledCouncilSkillsResponse = await app.inject({ method: "GET", url: "/api/v1/council/skills" });
assert.equal(enabledCouncilSkillsResponse.json<{ items: unknown[] }>().items.length, 5);

const councilMessageResponse = await app.inject({
  method: "POST",
  url: "/api/v1/council/sessions/council_route_test/messages",
  payload: { skillId: "jobs_product_lens", message: "Honeydo 是否应该保留 Dashboard？" },
});
assert.equal(councilMessageResponse.statusCode, 200);
assert.match(councilMessageResponse.json<{ content: string }>().content, /不会直接修改 Todo/);
assert.equal(Array.from(store.chatSessions.values()).some((session) => session.id === "council_route_test"), true, "Council route should persist ChatSession");
assert.equal(Array.from(store.chatMessages.values()).filter((message) => message.sessionId === "council_route_test").length, 2, "Council route should persist user and skill messages");

const councilHistoryResponse = await app.inject({ method: "GET", url: "/api/v1/council/sessions/council_route_test" });
assert.equal(councilHistoryResponse.statusCode, 200);
assert.equal(councilHistoryResponse.json<{ messages: unknown[] }>().messages.length, 2, "Council session history should replay user and skill messages");

const deleteExampleSkillResponse = await app.inject({ method: "DELETE", url: "/api/v1/settings/council-skills/jobs_product_lens" });
assert.equal(deleteExampleSkillResponse.statusCode, 200);

const enabledCouncilSkillsAfterDeleteResponse = await app.inject({ method: "GET", url: "/api/v1/council/skills" });
assert.equal(enabledCouncilSkillsAfterDeleteResponse.json<{ items: unknown[] }>().items.length, 4);

await app.close();

console.log("product routes test passed");
