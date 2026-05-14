import type { AgentActionPlan, AdvisorSkill, MarkdownDocument, TodoItem } from "@planbee/shared";

export interface PlanBeeProductStore {
  todos: Map<string, TodoItem>;
  docs: Map<string, MarkdownDocument>;
  actionPlans: Map<string, AgentActionPlan>;
  skills: Map<string, AdvisorSkill>;
}

const now = new Date().toISOString();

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
    skills: new Map<string, AdvisorSkill>([
      [
        "jobs_product_lens",
        {
          id: "jobs_product_lens",
          name: "乔布斯式产品直觉",
          shortName: "Product Lens",
          description: "用于极简产品取舍、体验判断和焦点收敛。",
          bestFor: ["产品取舍", "用户体验", "极简设计"],
          style: "克制、聚焦、重视端到端体验",
          disclaimer: "这是基于公开思想与方法论蒸馏的 AI 决策辅助 Skill，不代表真实人物本人。",
          enabled: true,
        },
      ],
    ]),
  };
}
