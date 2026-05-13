import { randomUUID } from "node:crypto";
import type { AgentAction, AgentActionPlan, AgentActionPlanStatus, CreateActionPlanInput, TodoItem } from "@planbee/shared";
import type { PlanBeeStore } from "../store/in-memory-store";

export class ActionPlanStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionPlanStateError";
  }
}

export function createActionPlan(store: PlanBeeStore, input: CreateActionPlanInput): AgentActionPlan {
  const now = new Date().toISOString();
  const plan: AgentActionPlan = {
    id: `plan_${randomUUID()}`,
    workspaceId: input.workspaceId,
    sessionId: input.sessionId,
    userMessage: input.userMessage,
    understanding: input.understanding,
    summary: input.summary,
    riskLevel: input.riskLevel,
    status: "pending_confirmation",
    requiresConfirmation: true,
    actions: input.actions.map((action) => ({
      ...action,
      id: action.id ?? `action_${randomUUID()}`,
      status: "pending" as const,
    })),
    createdAt: now,
  };

  store.actionPlans.set(plan.id, plan);
  return plan;
}

export function confirmAndExecuteActionPlan(store: PlanBeeStore, planId: string): AgentActionPlan {
  const plan = store.actionPlans.get(planId);
  if (!plan) {
    throw new ActionPlanStateError("ActionPlan not found.");
  }
  if (plan.status !== "pending_confirmation") {
    throw new ActionPlanStateError(`ActionPlan is not confirmable from status ${plan.status}.`);
  }

  const now = new Date().toISOString();
  const confirmedPlan: AgentActionPlan = {
    ...plan,
    status: "executing",
    confirmedAt: now,
    actions: plan.actions.map((action) => executeAction(store, plan.workspaceId, action, now)),
  };

  const failed = confirmedPlan.actions.some((action) => action.status === "failed");
  const finalStatus: AgentActionPlanStatus = failed ? "failed" : "executed";
  const executedPlan = {
    ...confirmedPlan,
    status: finalStatus,
    executedAt: new Date().toISOString(),
  };
  store.actionPlans.set(planId, executedPlan);
  return executedPlan;
}

function executeAction(store: PlanBeeStore, workspaceId: string, action: AgentAction, now: string): AgentAction {
  if (action.status === "executed") {
    return action;
  }

  if (action.type === "create_todo") {
    const payload = action.payload;
    if (typeof payload.title !== "string" || !payload.title.trim()) {
      return { ...action, status: "failed", error: "create_todo payload.title is required", executedAt: now };
    }
    const todo: TodoItem = {
      id: payload.id ?? `todo_${randomUUID()}`,
      workspaceId,
      title: payload.title.trim(),
      description: typeof payload.description === "string" ? payload.description : undefined,
      status: payload.status ?? "active",
      priority: payload.priority ?? "P3",
      type: typeof payload.type === "string" ? payload.type : "整理",
      dueAt: typeof payload.dueAt === "string" ? payload.dueAt : undefined,
      links: Array.isArray(payload.links) ? payload.links : [],
      sourceRawText: typeof payload.sourceRawText === "string" ? payload.sourceRawText : undefined,
      sourceSessionId: typeof payload.sourceSessionId === "string" ? payload.sourceSessionId : undefined,
      sourceDocId: typeof payload.sourceDocId === "string" ? payload.sourceDocId : undefined,
      createdVia: "agent",
      linkedDocIds: Array.isArray(payload.linkedDocIds) ? payload.linkedDocIds.filter((id): id is string => typeof id === "string") : [],
      createdAt: now,
      updatedAt: now,
    };
    store.todos.set(todo.id, todo);
    return { ...action, status: "executed", result: { todoId: todo.id }, executedAt: now };
  }

  return { ...action, status: "failed", error: `Unsupported action type: ${action.type}`, executedAt: now };
}
