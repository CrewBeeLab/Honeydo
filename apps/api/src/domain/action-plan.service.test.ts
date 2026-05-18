import assert from "node:assert/strict";
import { createActionPlan, confirmAndExecuteActionPlan } from "./action-plan.service";
import { createInMemoryProductStore } from "../product-store/in-memory-product-store";

const store = createInMemoryProductStore();
const initialTodoCount = store.todos.size;

const plan = createActionPlan(store, {
  workspaceId: "default",
  userMessage: "帮我新增一个待办：写后端框架文档",
  understanding: "用户希望新增一条待办，确认后写入 Todo。",
  summary: "新增 1 条待办",
  riskLevel: "low",
  actions: [
    {
      type: "create_todo",
      previewText: "新增：写后端框架文档",
      payload: {
        title: "写后端框架文档",
        priority: "P2",
        type: "开发",
      },
    },
  ],
});

assert.equal(store.todos.size, initialTodoCount, "pending ActionPlan must not write Todos");
assert.equal(plan.status, "pending_confirmation");
assert.ok(plan.expiresAt, "pending ActionPlan must have an expiry timestamp");
assert.ok(new Date(plan.expiresAt).getTime() > new Date(plan.createdAt).getTime(), "ActionPlan expiry must be after creation");

const executed = await confirmAndExecuteActionPlan(store, plan.id);

assert.equal(executed.status, "executed");
assert.equal(store.todos.size, initialTodoCount + 1, "confirmed ActionPlan creates Todo exactly once");

const updatePlan = createActionPlan(store, {
  workspaceId: "default",
  userMessage: "把完成 PlanBee v0.2 框架搭建改成 P2",
  understanding: "用户希望修改一条待办，确认后写入 Todo。",
  summary: "修改 1 条待办",
  riskLevel: "low",
  actions: [
    {
      type: "update_todo",
      targetId: "todo_seed_1",
      previewText: "修改：完成 PlanBee v0.2 框架搭建（priority=P2）",
      payload: {
        todoId: "todo_seed_1",
        priority: "P2",
      },
    },
  ],
});

assert.equal(store.todos.get("todo_seed_1")?.priority, "P1", "pending update must not modify Todo");

const executedUpdate = await confirmAndExecuteActionPlan(store, updatePlan.id);
assert.equal(executedUpdate.status, "executed");
assert.equal(store.todos.get("todo_seed_1")?.priority, "P2", "confirmed update_todo modifies Todo");

const completePlan = createActionPlan(store, {
  workspaceId: "default",
  userMessage: "把完成 PlanBee v0.2 框架搭建标记完成",
  understanding: "用户希望完成一条待办，确认后写入 Todo。",
  summary: "完成 1 条待办",
  riskLevel: "low",
  actions: [
    {
      type: "complete_todo",
      targetId: "todo_seed_1",
      previewText: "完成：完成 PlanBee v0.2 框架搭建",
      payload: {
        todoId: "todo_seed_1",
      },
    },
  ],
});

const executedComplete = await confirmAndExecuteActionPlan(store, completePlan.id);
assert.equal(executedComplete.status, "executed");
assert.equal(store.todos.get("todo_seed_1")?.status, "done", "confirmed complete_todo marks Todo done");
assert.ok(store.todos.get("todo_seed_1")?.completedAt, "complete_todo records completedAt");

const archivePlan = createActionPlan(store, {
  workspaceId: "default",
  userMessage: "归档完成 PlanBee v0.2 框架搭建",
  understanding: "用户希望归档一条待办，确认后写入 Todo。",
  summary: "归档 1 条待办",
  riskLevel: "medium",
  actions: [
    {
      type: "delete_todo",
      targetId: "todo_seed_1",
      previewText: "删除/归档：完成 PlanBee v0.2 框架搭建",
      payload: {
        todoId: "todo_seed_1",
      },
    },
  ],
});

const executedArchive = await confirmAndExecuteActionPlan(store, archivePlan.id);
assert.equal(executedArchive.status, "executed");
assert.equal(store.todos.get("todo_seed_1")?.status, "archived", "delete_todo maps to archive in MVP");
assert.ok(store.todos.get("todo_seed_1")?.archivedAt, "delete_todo records archivedAt");

const createDocPlan = createActionPlan(store, {
  workspaceId: "default",
  userMessage: "把 Agent 总结保存成文档",
  understanding: "用户希望创建一份 Markdown 文档，确认后写入 Docs。",
  summary: "创建 1 份文档",
  riskLevel: "low",
  actions: [
    {
      type: "create_doc",
      previewText: "创建文档：Agent Summary",
      payload: {
        title: "Agent Summary",
        content: "# Agent Summary\n\n- 已复核。",
        sourceType: "agent_chat",
        linkedTodoIds: ["todo_seed_1"],
      },
    },
  ],
});

const executedCreateDoc = await confirmAndExecuteActionPlan(store, createDocPlan.id);
const createdDocId = executedCreateDoc.actions[0]?.result?.docId;
assert.equal(executedCreateDoc.status, "executed");
assert.equal(typeof createdDocId, "string", "create_doc returns created doc id");
assert.equal(store.docs.get(String(createdDocId))?.title, "Agent Summary", "confirmed create_doc writes Docs");
assert.equal(store.todos.get("todo_seed_1")?.linkedDocIds.includes(String(createdDocId)), true, "create_doc links Todo when linkedTodoIds is provided");

const unlinkDocPlan = createActionPlan(store, {
  workspaceId: "default",
  userMessage: "取消文档和 Todo 的关联",
  understanding: "用户希望取消 Docs 与 Todo 的链接。",
  summary: "取消 1 个链接",
  riskLevel: "low",
  actions: [
    {
      type: "unlink_doc",
      targetId: "todo_seed_1",
      previewText: "取消链接：Agent Summary → Todo",
      payload: { docId: String(createdDocId), todoId: "todo_seed_1" },
    },
  ],
});

const executedUnlinkDoc = await confirmAndExecuteActionPlan(store, unlinkDocPlan.id);
assert.equal(executedUnlinkDoc.status, "executed");
assert.equal(store.docs.get(String(createdDocId))?.linkedTodoIds.includes("todo_seed_1"), false, "unlink_doc removes Doc side link");
assert.equal(store.todos.get("todo_seed_1")?.linkedDocIds.includes(String(createdDocId)), false, "unlink_doc removes Todo side link");

const expiringStore = createInMemoryProductStore();
const expiredPlan = createActionPlan(expiringStore, {
  workspaceId: "default",
  userMessage: "帮我新增一个已过期计划",
  understanding: "用于验证过期计划不可确认。",
  summary: "新增 1 条待办",
  riskLevel: "low",
  actions: [
    {
      type: "create_todo",
      previewText: "新增：已过期计划",
      payload: {
        title: "已过期计划",
      },
    },
  ],
});
expiringStore.actionPlans.set(expiredPlan.id, { ...expiredPlan, expiresAt: "2000-01-01T00:00:00.000Z" });
await assert.rejects(() => confirmAndExecuteActionPlan(expiringStore, expiredPlan.id), /expired/);
assert.equal(expiringStore.actionPlans.get(expiredPlan.id)?.status, "expired", "expired ActionPlan should be marked expired");

console.log("action-plan.service.test passed");
