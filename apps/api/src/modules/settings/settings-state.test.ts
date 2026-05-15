import assert from "node:assert/strict";
import type { TodoItem } from "@planbee/shared";
import { deleteUnusedTypeConfig, readAgentBehaviorSettings, readSettingsState, replacePriorities, updateAgentBehaviorSettings } from "./settings-state";

const initialSettings = readSettingsState();

assert.deepEqual(initialSettings.priorities.map((priority) => priority.code), ["P1", "P2", "P3", "P4"]);
assert.equal(readAgentBehaviorSettings().writeConfirmationRequired, true);

const unsafeBehavior = updateAgentBehaviorSettings({ dedupeThreshold: 0.1, writeConfirmationRequired: false, deleteSecondConfirm: false });
assert.equal(unsafeBehavior.dedupeThreshold, 0.6, "dedupe threshold keeps the scaffold safety floor");
assert.equal(unsafeBehavior.writeConfirmationRequired, true, "Agent writes remain confirmation-gated");
assert.equal(unsafeBehavior.deleteSecondConfirm, false);

replacePriorities(undefined);
assert.deepEqual(readSettingsState().priorities.map((priority) => priority.code), ["P1", "P2", "P3", "P4"]);

const todosUsingDevelopmentType: TodoItem[] = [
  {
    id: "todo_test_type_in_use",
    workspaceId: "default",
    title: "保留开发类型",
    status: "active",
    priority: "P3",
    type: "开发",
    createdVia: "manual",
    linkedDocIds: [],
    links: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

assert.equal(deleteUnusedTypeConfig("type开发", todosUsingDevelopmentType).status, "in_use");
assert.equal(deleteUnusedTypeConfig("type_missing", []).status, "not_found");

console.log("settings-state.test passed");
