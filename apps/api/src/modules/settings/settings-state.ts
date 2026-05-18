import type { AgentBehaviorConfig, PriorityConfig, TodoItem, TypeConfig } from "@planbee/shared";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";

export type AgentBehaviorSettings = AgentBehaviorConfig;

export interface AgentBehaviorSettingsInput {
  dedupeThreshold?: number;
  writeConfirmationRequired?: boolean;
  deleteSecondConfirm?: boolean;
}

const MIN_DEDUPE_THRESHOLD = 0.6;

export function createDefaultPriorities(): PriorityConfig[] {
  return [
  { code: "P1", name: "Critical", rank: 1 },
  { code: "P2", name: "High", rank: 2 },
  { code: "P3", name: "Normal", rank: 3, isDefault: true },
  { code: "P4", name: "Low", rank: 4 },
  ];
}

export function createDefaultTypes(): TypeConfig[] {
  return [
  { id: "type整理", name: "整理", sortOrder: 1 },
  { id: "type开发", name: "开发", sortOrder: 2 },
  { id: "type沟通", name: "沟通", sortOrder: 3 },
  { id: "type决策", name: "决策", sortOrder: 4 },
  ];
}

export function createDefaultAgentBehavior(workspaceId = "default"): AgentBehaviorConfig {
  return {
    id: workspaceId,
    workspaceId,
    dedupeThreshold: 0.82,
    writeConfirmationRequired: true,
    deleteSecondConfirm: true,
  };
}

const priorities: PriorityConfig[] = createDefaultPriorities();
const types: TypeConfig[] = createDefaultTypes();

let agentBehavior: AgentBehaviorSettings = {
  id: "default",
  workspaceId: "default",
  dedupeThreshold: 0.82,
  writeConfirmationRequired: true,
  deleteSecondConfirm: true,
};

export function seedDefaultSettings(store: PlanBeeProductStore, workspaceId = "default"): void {
  if (store.priorities.size === 0) for (const priority of createDefaultPriorities()) store.priorities.set(priority.code, priority);
  if (store.types.size === 0) for (const type of createDefaultTypes()) store.types.set(type.id, type);
  if (!store.agentBehavior.has(workspaceId)) store.agentBehavior.set(workspaceId, createDefaultAgentBehavior(workspaceId));
}

export function readSettingsStateFromStore(store: PlanBeeProductStore, workspaceId = "default"): { priorities: PriorityConfig[]; types: TypeConfig[]; agentBehavior: AgentBehaviorSettings } {
  seedDefaultSettings(store, workspaceId);
  return {
    priorities: Array.from(store.priorities.values()).sort((a, b) => a.rank - b.rank),
    types: Array.from(store.types.values()).sort((a, b) => a.sortOrder - b.sortOrder),
    agentBehavior: readAgentBehaviorSettingsFromStore(store, workspaceId),
  };
}

export function replacePrioritiesInStore(store: PlanBeeProductStore, nextPriorities: PriorityConfig[] | undefined): PriorityConfig[] {
  seedDefaultSettings(store);
  if (Array.isArray(nextPriorities) && nextPriorities.length > 0) {
    store.priorities.clear();
    for (const priority of nextPriorities) store.priorities.set(priority.code, priority);
  }
  return Array.from(store.priorities.values()).sort((a, b) => a.rank - b.rank);
}

export function createTypeConfigInStore(store: PlanBeeProductStore, input: Partial<TypeConfig>): TypeConfig {
  seedDefaultSettings(store);
  const type: TypeConfig = { id: input.id ?? createTimestampedId("type"), name: input.name?.trim() ?? "", sortOrder: input.sortOrder ?? store.types.size + 1, description: input.description };
  store.types.set(type.id, type);
  return type;
}

export function updateTypeConfigInStore(store: PlanBeeProductStore, typeId: string, input: Partial<TypeConfig>): TypeConfig | undefined {
  seedDefaultSettings(store);
  const type = store.types.get(typeId);
  if (!type) return undefined;
  const updated = { ...type, ...input, id: type.id };
  store.types.set(type.id, updated);
  return updated;
}

export function deleteUnusedTypeConfigInStore(store: PlanBeeProductStore, typeId: string, todos: Iterable<TodoItem>): { status: "deleted"; type: TypeConfig } | { status: "not_found" } | { status: "in_use" } {
  seedDefaultSettings(store);
  const type = store.types.get(typeId);
  if (!type) return { status: "not_found" };
  const inUse = Array.from(todos).some((todo) => todo.type === type.name || todo.type === type.id);
  if (inUse) return { status: "in_use" };
  store.types.delete(typeId);
  return { status: "deleted", type };
}

export function readAgentBehaviorSettingsFromStore(store: PlanBeeProductStore, workspaceId = "default"): AgentBehaviorSettings {
  seedDefaultSettings(store, workspaceId);
  return store.agentBehavior.get(workspaceId) ?? createDefaultAgentBehavior(workspaceId);
}

export function updateAgentBehaviorSettingsInStore(store: PlanBeeProductStore, input: AgentBehaviorSettingsInput, workspaceId = "default"): AgentBehaviorSettings {
  const current = readAgentBehaviorSettingsFromStore(store, workspaceId);
  const updated = mergeAgentBehaviorSettings(input, current);
  store.agentBehavior.set(workspaceId, updated);
  return updated;
}

export function readSettingsState(): { priorities: PriorityConfig[]; types: TypeConfig[]; agentBehavior: AgentBehaviorSettings } {
  return { priorities, types, agentBehavior };
}

export function replacePriorities(nextPriorities: PriorityConfig[] | undefined): PriorityConfig[] {
  if (Array.isArray(nextPriorities) && nextPriorities.length > 0) {
    priorities.splice(0, priorities.length, ...nextPriorities);
  }
  return priorities;
}

export function createTypeConfig(input: Partial<TypeConfig>): TypeConfig {
  const type: TypeConfig = { id: input.id ?? createTimestampedId("type"), name: input.name?.trim() ?? "", sortOrder: input.sortOrder ?? types.length + 1, description: input.description };
  types.push(type);
  return type;
}

export function updateTypeConfig(typeId: string, input: Partial<TypeConfig>): TypeConfig | undefined {
  const index = types.findIndex((type) => type.id === typeId);
  if (index < 0) {
    return undefined;
  }
  types[index] = { ...types[index], ...input, id: types[index].id };
  return types[index];
}

export function deleteUnusedTypeConfig(typeId: string, todos: Iterable<TodoItem>): { status: "deleted"; type: TypeConfig } | { status: "not_found" } | { status: "in_use" } {
  const index = types.findIndex((type) => type.id === typeId);
  if (index < 0) {
    return { status: "not_found" };
  }

  const type = types[index];
  const inUse = Array.from(todos).some((todo) => todo.type === type.name || todo.type === type.id);
  if (inUse) {
    return { status: "in_use" };
  }

  const [removed] = types.splice(index, 1);
  return { status: "deleted", type: removed };
}

export function readAgentBehaviorSettings(): AgentBehaviorSettings {
  return agentBehavior;
}

export function updateAgentBehaviorSettings(input: AgentBehaviorSettingsInput): AgentBehaviorSettings {
  agentBehavior = mergeAgentBehaviorSettings(input, agentBehavior);
  return agentBehavior;
}

function mergeAgentBehaviorSettings(input: AgentBehaviorSettingsInput, current: AgentBehaviorSettings): AgentBehaviorSettings {
  const dedupeThreshold = typeof input.dedupeThreshold === "number" ? Math.max(input.dedupeThreshold, MIN_DEDUPE_THRESHOLD) : current.dedupeThreshold;
  return {
    id: current.id,
    workspaceId: current.workspaceId,
    dedupeThreshold,
    writeConfirmationRequired: true,
    deleteSecondConfirm: input.deleteSecondConfirm ?? current.deleteSecondConfirm,
  };
}
