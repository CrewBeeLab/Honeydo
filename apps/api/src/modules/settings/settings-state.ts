import type { AdvisorSkill, AgentBehaviorConfig, PriorityConfig, TodoItem, TypeConfig } from "@honeydo/shared";
import type { HoneydoProductStore } from "../../product-store/product-store";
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

export function createDefaultCouncilSkills(): AdvisorSkill[] {
  return [
    {
      id: "jobs_product_lens",
      name: "乔布斯式产品直觉",
      shortName: "Jobs Lens",
      description: "聚焦产品取舍、端到端体验、极简设计和用户感知价值。",
      bestFor: ["产品定位", "用户体验", "功能取舍", "极简设计"],
      style: "直接、审美导向、强调少而精和端到端体验。",
      disclaimer: "这是基于公开思想与方法论蒸馏的 AI 决策辅助 Skill，不代表真实人物本人。",
      enabled: true,
    },
    {
      id: "munger_mental_models",
      name: "芒格式多元思维模型",
      shortName: "Munger Lens",
      description: "用反向思考、概率、激励机制和多学科模型识别风险。",
      bestFor: ["风险判断", "长期决策", "商业模式", "避免错误"],
      style: "理性、反向思考、重视激励机制和复杂系统中的误判。",
      disclaimer: "这是基于公开思想与方法论蒸馏的 AI 决策辅助 Skill，不代表真实人物本人。",
      enabled: true,
    },
    {
      id: "bezos_long_term",
      name: "贝索斯式长期主义",
      shortName: "Bezos Lens",
      description: "从长期用户价值、飞轮、可规模化系统和高标准审视决策。",
      bestFor: ["长期战略", "用户价值", "飞轮效应", "规模化系统"],
      style: "长期主义、用户倒推、重视高标准和可复利结构。",
      disclaimer: "这是基于公开思想与方法论蒸馏的 AI 决策辅助 Skill，不代表真实人物本人。",
      enabled: true,
    },
    {
      id: "drucker_management",
      name: "德鲁克式管理诊断",
      shortName: "Drucker Lens",
      description: "帮助澄清目标、责任边界、有效性和组织执行重点。",
      bestFor: ["目标管理", "责任边界", "组织效率", "有效性"],
      style: "先问正确的问题，明确目标、贡献、责任和可衡量结果。",
      disclaimer: "这是基于公开思想与方法论蒸馏的 AI 决策辅助 Skill，不代表真实人物本人。",
      enabled: true,
    },
    {
      id: "feynman_explainer",
      name: "费曼式解释器",
      shortName: "Feynman Lens",
      description: "把复杂问题拆成可解释、可检验、可学习的简单结构。",
      bestFor: ["概念拆解", "理解检验", "学习路径", "简单表达"],
      style: "用简单语言解释本质，暴露不懂之处，并推动可验证理解。",
      disclaimer: "这是基于公开思想与方法论蒸馏的 AI 决策辅助 Skill，不代表真实人物本人。",
      enabled: true,
    },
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

export function seedDefaultSettings(store: HoneydoProductStore, workspaceId = "default"): void {
  if (store.priorities.size === 0) for (const priority of createDefaultPriorities()) store.priorities.set(priority.code, priority);
  if (store.types.size === 0) for (const type of createDefaultTypes()) store.types.set(type.id, type);
  if (!store.agentBehavior.has(workspaceId)) store.agentBehavior.set(workspaceId, createDefaultAgentBehavior(workspaceId));
}

export function readSettingsStateFromStore(store: HoneydoProductStore, workspaceId = "default"): { priorities: PriorityConfig[]; types: TypeConfig[]; agentBehavior: AgentBehaviorSettings } {
  seedDefaultSettings(store, workspaceId);
  return {
    priorities: Array.from(store.priorities.values()).sort((a, b) => a.rank - b.rank),
    types: Array.from(store.types.values()).sort((a, b) => a.sortOrder - b.sortOrder),
    agentBehavior: readAgentBehaviorSettingsFromStore(store, workspaceId),
  };
}

export function replacePrioritiesInStore(store: HoneydoProductStore, nextPriorities: PriorityConfig[] | undefined): PriorityConfig[] {
  seedDefaultSettings(store);
  if (Array.isArray(nextPriorities) && nextPriorities.length > 0) {
    store.priorities.clear();
    for (const priority of nextPriorities) store.priorities.set(priority.code, priority);
  }
  return Array.from(store.priorities.values()).sort((a, b) => a.rank - b.rank);
}

export function createTypeConfigInStore(store: HoneydoProductStore, input: Partial<TypeConfig>): TypeConfig {
  seedDefaultSettings(store);
  const type: TypeConfig = { id: input.id ?? createTimestampedId("type"), name: input.name?.trim() ?? "", sortOrder: input.sortOrder ?? store.types.size + 1, description: input.description };
  store.types.set(type.id, type);
  return type;
}

export function updateTypeConfigInStore(store: HoneydoProductStore, typeId: string, input: Partial<TypeConfig>): TypeConfig | undefined {
  seedDefaultSettings(store);
  const type = store.types.get(typeId);
  if (!type) return undefined;
  const updated = { ...type, ...input, id: type.id };
  store.types.set(type.id, updated);
  return updated;
}

export function deleteUnusedTypeConfigInStore(store: HoneydoProductStore, typeId: string, todos: Iterable<TodoItem>): { status: "deleted"; type: TypeConfig } | { status: "not_found" } | { status: "in_use" } {
  seedDefaultSettings(store);
  const type = store.types.get(typeId);
  if (!type) return { status: "not_found" };
  const inUse = Array.from(todos).some((todo) => todo.type === type.name || todo.type === type.id);
  if (inUse) return { status: "in_use" };
  store.types.delete(typeId);
  return { status: "deleted", type };
}

export function readAgentBehaviorSettingsFromStore(store: HoneydoProductStore, workspaceId = "default"): AgentBehaviorSettings {
  seedDefaultSettings(store, workspaceId);
  return store.agentBehavior.get(workspaceId) ?? createDefaultAgentBehavior(workspaceId);
}

export function updateAgentBehaviorSettingsInStore(store: HoneydoProductStore, input: AgentBehaviorSettingsInput, workspaceId = "default"): AgentBehaviorSettings {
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
    deleteSecondConfirm: true,
  };
}
