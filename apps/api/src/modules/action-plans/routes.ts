import type { FastifyInstance } from "fastify";
import type { AgentActionPlan, DedupeDecisionRecord, MessageType } from "@honeydo/shared";
import { appendAuditEvent } from "../../domain/audit.service";
import { confirmAndExecuteActionPlan } from "../../domain/action-plan.service";
import { recordDedupeDecisions } from "../../domain/dedupe-feedback.service";
import { reportProductCommitToWaggle } from "../../agent-harness/waggle/waggle-product-commit-reporter";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";
import { getWorkspaceId } from "../../shared/request-context";
import { appendChatMessage } from "../chat/chat-session-store";

export function registerActionPlanRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.get("/:planId", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const workspaceId = getWorkspaceId(request);
    const plan = productStore.actionPlans.get(planId);
    if (!plan || plan.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    return plan;
  });

  app.post("/:planId/confirm", async (request, reply) => {
    try {
      const { planId } = request.params as { planId: string };
      const plan = productStore.actionPlans.get(planId);
      if (!plan || plan.workspaceId !== getWorkspaceId(request)) {
        reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
        return;
      }
      const wasPending = plan.status === "pending_confirmation";
      const confirmedPlan = await confirmAndExecuteActionPlan(productStore, planId);
      const auditEvent = appendAuditEvent(productStore, { workspaceId: confirmedPlan.workspaceId, actorType: "agent", eventType: "action_plan_confirmed", targetType: "action_plan", targetId: confirmedPlan.id, payload: { status: confirmedPlan.status, actions: confirmedPlan.actions.map((action) => ({ type: action.type, status: action.status, targetId: action.targetId, result: action.result, error: action.error })) } });
      await reportProductCommitToWaggle(productStore, confirmedPlan, { productAuditRef: auditEvent.id });
      if (wasPending && confirmedPlan.sessionId) appendChatMessage(productStore, { sessionId: confirmedPlan.sessionId, role: "agent", content: confirmedPlan.status === "executed" ? "ActionPlan executed." : "ActionPlan execution finished with failures.", messageType: "execution_result", payload: { actionPlanId: confirmedPlan.id, plan: confirmedPlan } });
      return confirmedPlan;
    } catch (error) {
      const message = error instanceof Error ? error.message : "ActionPlan confirmation failed";
      reply.status(409).send(apiError("ACTION_PLAN_NOT_CONFIRMABLE", message));
      return;
    }
  });

  app.post("/:planId/cancel", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const workspaceId = getWorkspaceId(request);
    const plan = productStore.actionPlans.get(planId);
    if (!plan || plan.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    const cancelled = { ...plan, status: "cancelled" as const };
    productStore.actionPlans.set(plan.id, cancelled);
    appendAuditEvent(productStore, { workspaceId, actorType: "agent", eventType: "action_plan_cancelled", targetType: "action_plan", targetId: plan.id });
    return cancelled;
  });

  app.post("/:planId/revise", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const workspaceId = getWorkspaceId(request);
    const plan = productStore.actionPlans.get(planId);
    if (!plan || plan.workspaceId !== workspaceId) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    if (plan.status !== "pending_confirmation") {
      reply.status(409).send(apiError("ACTION_PLAN_NOT_REVISABLE", "Only pending ActionPlans can be revised"));
      return;
    }
    const body = request.body as Partial<AgentActionPlan> & { dedupeDecisions?: DedupeDecisionRecord[]; feedback?: ActionPlanRevisionFeedback };
    const revised = {
      ...plan,
      understanding: body.understanding ?? plan.understanding,
      summary: body.summary ?? plan.summary,
      actions: body.actions ?? plan.actions,
    };
    productStore.actionPlans.set(plan.id, revised);
    if (revised.sessionId) appendRevisionFeedbackMessages(productStore, revised, body.feedback);
    if (body.dedupeDecisions?.length && revised.sessionId) {
      recordDedupeDecisions(productStore, workspaceId, body.dedupeDecisions);
      appendChatMessage(productStore, { sessionId: revised.sessionId, role: "system", content: "已记录重复处理反馈。", messageType: "duplicate", payload: { actionPlanId: revised.id, dedupeDecisions: body.dedupeDecisions } });
      appendAuditEvent(productStore, { workspaceId, actorType: "agent", eventType: "dedupe_feedback_recorded", targetType: "action_plan", targetId: revised.id, payload: { decisions: body.dedupeDecisions } });
    }
    return revised;
  });
}

interface ActionPlanRevisionFeedback {
  messageType?: MessageType;
  content?: string;
  payload?: Record<string, unknown>;
}

function appendRevisionFeedbackMessages(productStore: HoneydoProductStore, plan: AgentActionPlan, feedback?: ActionPlanRevisionFeedback): void {
  if (!plan.sessionId) return;
  if (!feedback?.content) return;
  const messageType = feedback.messageType === "clarification" ? "clarification" : "correction";
  const payload = feedback.payload ?? {};
  appendChatMessage(productStore, { sessionId: plan.sessionId, role: "user", content: feedback.content, messageType, payload: { ...payload, actionPlanId: plan.id } });
  appendChatMessage(productStore, { sessionId: plan.sessionId, role: "agent", content: "我已根据你的反馈更新理解和 ActionPlan；最终执行前仍需你确认。", messageType: "confirmation", payload: { actionPlanId: plan.id, summary: plan.summary } });
}
