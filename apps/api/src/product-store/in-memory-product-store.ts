import type { AgentActionPlan, AdvisorSkill, ChatMessage, ChatSession, MarkdownDocument, TodoItem, AgentBehaviorConfig, PriorityConfig, TypeConfig } from "@planbee/shared";
import { createDefaultAgentBehavior, createDefaultPriorities, createDefaultTypes } from "../modules/settings/settings-state";
import { nowIso } from "../shared/time";
import type { PlanBeeProductStore } from "./product-store";

export type { PlanBeeProductStore } from "./product-store";

const now = nowIso();

export function createInMemoryProductStore(): PlanBeeProductStore {
  return {
    todos: new Map<string, TodoItem>([
      [
        "todo_seed_1",
        {
          id: "todo_seed_1",
          workspaceId: "default",
          title: "完成 PlanBee v0.2 框架搭建",
          description: "建立 Todos、Agent、Council、Docs 与 Settings 的后端边界。",
          status: "active",
          priority: "P1",
          type: "开发",
          createdVia: "manual",
          linkedDocIds: [],
          links: [],
          createdAt: now,
          updatedAt: now,
        },
      ],
    ]),
    docs: new Map<string, MarkdownDocument>(),
    actionPlans: new Map<string, AgentActionPlan>(),
    chatSessions: new Map<string, ChatSession>(),
    chatMessages: new Map<string, ChatMessage>(),
    skills: new Map<string, AdvisorSkill>(createDefaultCouncilSkills().map((skill) => [skill.id, skill])),
    priorities: new Map<string, PriorityConfig>(createDefaultPriorities().map((priority) => [priority.code, priority])),
    types: new Map<string, TypeConfig>(createDefaultTypes().map((type) => [type.id, type])),
    agentBehavior: new Map<string, AgentBehaviorConfig>([["default", createDefaultAgentBehavior("default")]]),
  };
}

function createDefaultCouncilSkills(): AdvisorSkill[] {
  return [
    {
      id: "example_product_lens",
      name: "示例：产品取舍顾问",
      shortName: "Example Lens",
      description: "一个可修改或删除的 Council Skill 示例，用于展示用户可自定义的决策辅助风格。",
      bestFor: ["产品取舍", "体验判断", "风险识别"],
      style: "先判断目标，再列出取舍、风险和下一步。",
      disclaimer: "这是用户可自定义的 AI 决策辅助 Skill 示例，不代表真实人物本人。",
      enabled: true,
    },
  ];
}
