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

const executed = confirmAndExecuteActionPlan(store, plan.id);

assert.equal(executed.status, "executed");
assert.equal(store.todos.size, initialTodoCount + 1, "confirmed ActionPlan creates Todo exactly once");

console.log("action-plan.service.test passed");
