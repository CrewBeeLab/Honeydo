import type { AgentActionPlan, AgentActionPlanStatus, CreateActionPlanInput } from "@planbee/shared";
import type { PlanBeeProductStore } from "../product-store/product-store";
import { createActionId, createPlanId } from "../shared/ids";
import { nowIso } from "../shared/time";
import { executeConfirmedAction } from "./action-plan-executor";

export class ActionPlanStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionPlanStateError";
  }
}

export function createActionPlan(productStore: PlanBeeProductStore, input: CreateActionPlanInput): AgentActionPlan {
  const now = nowIso();
  const plan: AgentActionPlan = {
    id: createPlanId(),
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
      id: action.id ?? createActionId(),
      status: "pending" as const,
    })),
    createdAt: now,
  };

  productStore.actionPlans.set(plan.id, plan);
  return plan;
}

export function confirmAndExecuteActionPlan(productStore: PlanBeeProductStore, planId: string): AgentActionPlan {
  const plan = productStore.actionPlans.get(planId);
  if (!plan) {
    throw new ActionPlanStateError("ActionPlan not found.");
  }
  if (plan.status !== "pending_confirmation") {
    throw new ActionPlanStateError(`ActionPlan is not confirmable from status ${plan.status}.`);
  }

  const now = nowIso();
  const confirmedPlan: AgentActionPlan = {
    ...plan,
    status: "executing",
    confirmedAt: now,
    actions: plan.actions.map((action) => executeConfirmedAction(productStore, plan.workspaceId, action, now)),
  };

  const failed = confirmedPlan.actions.some((action) => action.status === "failed");
  const finalStatus: AgentActionPlanStatus = failed ? "failed" : "executed";
  const executedPlan = {
    ...confirmedPlan,
    status: finalStatus,
    executedAt: nowIso(),
  };
  productStore.actionPlans.set(planId, executedPlan);
  return executedPlan;
}
