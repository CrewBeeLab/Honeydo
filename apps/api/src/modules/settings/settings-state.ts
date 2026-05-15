import type { PriorityConfig, TodoItem, TypeConfig } from "@planbee/shared";
import { createTimestampedId } from "../../shared/ids";

export interface AgentBehaviorSettings {
  dedupeThreshold: number;
  writeConfirmationRequired: true;
  deleteSecondConfirm: boolean;
}

export interface AgentBehaviorSettingsInput {
  dedupeThreshold?: number;
  writeConfirmationRequired?: boolean;
  deleteSecondConfirm?: boolean;
}

const MIN_DEDUPE_THRESHOLD = 0.6;

const priorities: PriorityConfig[] = [
  { code: "P1", name: "Critical", rank: 1 },
  { code: "P2", name: "High", rank: 2 },
  { code: "P3", name: "Normal", rank: 3, isDefault: true },
  { code: "P4", name: "Low", rank: 4 },
];

const types: TypeConfig[] = [
  { id: "type整理", name: "整理", sortOrder: 1 },
  { id: "type开发", name: "开发", sortOrder: 2 },
  { id: "type沟通", name: "沟通", sortOrder: 3 },
  { id: "type决策", name: "决策", sortOrder: 4 },
];

let agentBehavior: AgentBehaviorSettings = {
  dedupeThreshold: 0.82,
  writeConfirmationRequired: true,
  deleteSecondConfirm: true,
};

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
  agentBehavior = mergeAgentBehaviorSettings(input);
  return agentBehavior;
}

function mergeAgentBehaviorSettings(input: AgentBehaviorSettingsInput): AgentBehaviorSettings {
  const dedupeThreshold = typeof input.dedupeThreshold === "number" ? Math.max(input.dedupeThreshold, MIN_DEDUPE_THRESHOLD) : agentBehavior.dedupeThreshold;
  return {
    dedupeThreshold,
    writeConfirmationRequired: true,
    deleteSecondConfirm: input.deleteSecondConfirm ?? agentBehavior.deleteSecondConfirm,
  };
}
