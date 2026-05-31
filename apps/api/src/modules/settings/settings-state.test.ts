import assert from "node:assert/strict";
import type { TodoItem } from "@honeydo/shared";
import { createInMemoryProductStore } from "../../product-store/in-memory-product-store";
import { deleteUnusedTypeConfig, deleteUnusedTypeConfigInStore, readAgentBehaviorSettings, readAgentBehaviorSettingsFromStore, readSettingsState, readSettingsStateFromStore, replacePriorities, replacePrioritiesInStore, updateAgentBehaviorSettings, updateAgentBehaviorSettingsInStore } from "./settings-state";

const initialSettings = readSettingsState();

assert.deepEqual(initialSettings.priorities.map((priority) => priority.code), ["P1", "P2", "P3", "P4"]);
assert.equal(readAgentBehaviorSettings().writeConfirmationRequired, true);

const unsafeBehavior = updateAgentBehaviorSettings({ dedupeThreshold: 0.1, writeConfirmationRequired: false, deleteSecondConfirm: false });
assert.equal(unsafeBehavior.dedupeThreshold, 0.6, "dedupe threshold keeps the scaffold safety floor");
assert.equal(unsafeBehavior.writeConfirmationRequired, true, "Agent writes remain confirmation-gated");
assert.equal(unsafeBehavior.deleteSecondConfirm, true, "destructive Agent flows keep second confirmation locked on");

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

const store = createInMemoryProductStore();
const storeSettings = readSettingsStateFromStore(store, "workspace_settings_test");
assert.deepEqual(storeSettings.priorities.map((priority) => priority.code), ["P1", "P2", "P3", "P4"]);
assert.equal(storeSettings.agentBehavior.workspaceId, "workspace_settings_test");

const storeBehavior = updateAgentBehaviorSettingsInStore(store, { dedupeThreshold: 0.2, writeConfirmationRequired: false, deleteSecondConfirm: false }, "workspace_settings_test");
assert.equal(storeBehavior.dedupeThreshold, 0.6, "store-backed settings keep the dedupe safety floor");
assert.equal(storeBehavior.writeConfirmationRequired, true, "store-backed Agent writes remain confirmation-gated");
assert.equal(readAgentBehaviorSettingsFromStore(store, "workspace_settings_test").deleteSecondConfirm, true, "store-backed destructive Agent flows keep second confirmation locked on");

replacePrioritiesInStore(store, undefined);
assert.deepEqual(readSettingsStateFromStore(store).priorities.map((priority) => priority.code), ["P1", "P2", "P3", "P4"]);
assert.equal(deleteUnusedTypeConfigInStore(store, "type开发", todosUsingDevelopmentType).status, "in_use");
assert.equal(deleteUnusedTypeConfigInStore(store, "type_missing", []).status, "not_found");

console.log("settings-state.test passed");
