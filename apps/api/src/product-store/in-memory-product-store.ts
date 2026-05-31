import type { AgentActionPlan, AdvisorSkill, ChatMessage, ChatSession, MarkdownDocument, TodoItem, AgentBehaviorConfig, PriorityConfig, TypeConfig } from "@honeydo/shared";
import { createDefaultAgentBehavior, createDefaultCouncilSkills, createDefaultPriorities, createDefaultTypes } from "../modules/settings/settings-state";
import { nowIso } from "../shared/time";
import type { HoneydoProductStore } from "./product-store";

export type { HoneydoProductStore } from "./product-store";

const now = nowIso();

export function createInMemoryProductStore(): HoneydoProductStore {
  return {
    todos: new Map<string, TodoItem>([
      [
        "todo_seed_1",
        {
          id: "todo_seed_1",
          workspaceId: "default",
          title: "完成 Honeydo v0.2 框架搭建",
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
    auditLogs: new Map(),
    dedupeFeedback: new Map(),
    agentRuns: new Map(),
    agentRunEvents: new Map(),
    agentToolCalls: new Map(),
    idempotencyKeys: new Map(),
  };
}
