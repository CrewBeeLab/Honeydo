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

process.env.NODE_ENV = "test";
const { buildApp } = await import("../../main");
const routeStore = createInMemoryProductStore();
const app = buildApp(routeStore);
await app.ready();

const updateResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "把完成 PlanBee v0.2 框架搭建改成 P2" },
});

assert.equal(updateResponse.statusCode, 200);
const updateBody = updateResponse.json() as { actionPlanId?: string; cards?: Array<{ type: string; payload: unknown }> };
assert.ok(updateBody.actionPlanId, "Agent update intent should create an ActionPlan");
const updateActionPlan = updateBody.cards?.find((card) => card.type === "action_plan")?.payload as { actions?: Array<{ type?: string; targetId?: string }> } | undefined;
assert.equal(updateActionPlan?.actions?.[0]?.type, "update_todo");
assert.equal(updateActionPlan?.actions?.[0]?.targetId, "todo_seed_1");
assert.equal(routeStore.todos.get("todo_seed_1")?.priority, "P1", "pending Agent update must not write Todo");

const updateConfirmResponse = await app.inject({
  method: "POST",
  url: `/api/v1/agent/action-plans/${updateBody.actionPlanId}/confirm`,
});

assert.equal(updateConfirmResponse.statusCode, 200);
assert.equal(routeStore.todos.get("todo_seed_1")?.priority, "P2", "confirmed Agent update writes Todo");

const completeResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "把完成 PlanBee v0.2 框架搭建标记完成" },
});
const completeBody = completeResponse.json() as { actionPlanId?: string; cards?: Array<{ type: string; payload: unknown }> };
const completeActionPlan = completeBody.cards?.find((card) => card.type === "action_plan")?.payload as { actions?: Array<{ type?: string }> } | undefined;
assert.equal(completeActionPlan?.actions?.[0]?.type, "complete_todo");
assert.ok(completeBody.actionPlanId);
await app.inject({ method: "POST", url: `/api/v1/agent/action-plans/${completeBody.actionPlanId}/confirm` });
assert.equal(routeStore.todos.get("todo_seed_1")?.status, "done", "confirmed Agent complete marks Todo done");

const deleteResponse = await app.inject({
  method: "POST",
  url: "/api/v1/agent/sessions/session_route_test/messages",
  payload: { message: "删除完成 PlanBee v0.2 框架搭建" },
});
const deleteBody = deleteResponse.json() as { actionPlanId?: string; cards?: Array<{ type: string; payload: unknown }> };
const deleteActionPlan = deleteBody.cards?.find((card) => card.type === "action_plan")?.payload as { actions?: Array<{ type?: string }>; riskLevel?: string } | undefined;
assert.equal(deleteActionPlan?.actions?.[0]?.type, "delete_todo");
assert.equal(deleteActionPlan?.riskLevel, "medium");
assert.ok(deleteBody.actionPlanId);
await app.inject({ method: "POST", url: `/api/v1/agent/action-plans/${deleteBody.actionPlanId}/confirm` });
assert.equal(routeStore.todos.get("todo_seed_1")?.status, "archived", "confirmed Agent delete maps to archive");

const sessionHistoryResponse = await app.inject({ method: "GET", url: "/api/v1/agent/sessions/session_route_test" });
assert.equal(sessionHistoryResponse.statusCode, 200);
assert.equal(sessionHistoryResponse.json<{ messages: unknown[] }>().messages.length, 6, "Agent session history should replay user and agent messages");

await app.close();

console.log("agent routes extraction test passed");
