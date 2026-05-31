import type { AgentActionPlan, AgentActionPlanStatus, CreateActionPlanInput } from "@honeydo/shared";
import type { HoneydoProductStore } from "../product-store/product-store";
import { createActionId, createPlanId } from "../shared/ids";
import { nowIso } from "../shared/time";
import { executeConfirmedAction } from "./action-plan-executor";

const DEFAULT_ACTION_PLAN_TTL_MS = 30 * 60 * 1000;

export class ActionPlanStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ActionPlanStateError";
  }
}

export function createActionPlan(productStore: HoneydoProductStore, input: CreateActionPlanInput): AgentActionPlan {
  const now = nowIso();
  const expiresAt = new Date(new Date(now).getTime() + DEFAULT_ACTION_PLAN_TTL_MS).toISOString();
  const plan: AgentActionPlan = {
    id: createPlanId(),
    workspaceId: input.workspaceId,
    sessionId: input.sessionId,
    agentRunId: input.agentRunId,
    userMessageId: input.userMessageId,
    userMessage: input.userMessage,
    understanding: input.understanding,
    summary: input.summary,
    riskLevel: input.riskLevel,
    status: "pending_confirmation",
    requiresConfirmation: true,
    actions: input.actions.map((action) => ({
      ...action,
      id: action.id ?? createActionId(),
      idempotencyKey: action.idempotencyKey ?? `${input.workspaceId}:${input.sessionId ?? "no_session"}:${action.type}:${action.targetId ?? action.payload?.candidateId ?? action.payload?.title ?? createActionId()}`,
      status: "pending" as const,
    })),
    createdAt: now,
    expiresAt,
  };

  productStore.actionPlans.set(plan.id, plan);
  return plan;
}

export async function confirmAndExecuteActionPlan(productStore: HoneydoProductStore, planId: string): Promise<AgentActionPlan> {
  const execute = () => confirmAndExecuteActionPlanUnsafe(productStore, planId);
  return productStore.transaction ? productStore.transaction(execute) : execute();
}

function confirmAndExecuteActionPlanUnsafe(productStore: HoneydoProductStore, planId: string): AgentActionPlan {
  const plan = productStore.actionPlans.get(planId);
  if (!plan) {
    throw new ActionPlanStateError("ActionPlan not found.");
  }
  if (plan.status === "executed" || plan.status === "failed" || plan.status === "cancelled") {
    return plan;
  }
  if (plan.status !== "pending_confirmation") {
    throw new ActionPlanStateError(`ActionPlan is not confirmable from status ${plan.status}.`);
  }
  if (isExpired(plan.expiresAt)) {
    const expiredPlan: AgentActionPlan = { ...plan, status: "expired" };
    productStore.actionPlans.set(planId, expiredPlan);
    throw new ActionPlanStateError("ActionPlan has expired and must be regenerated.");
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

function isExpired(expiresAt: string | undefined): boolean {
  if (!expiresAt) return false;
  const expiresAtTime = new Date(expiresAt).getTime();
  return Number.isFinite(expiresAtTime) && expiresAtTime <= Date.now();
}
