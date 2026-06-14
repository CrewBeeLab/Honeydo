import { createHash } from "node:crypto";
import type { AgentAction, AgentActionPlan } from "@honeydo/shared";
import { createWaggleClient } from "@crewbeelab/waggle-sdk/client";
import type { ConfirmationDecisionRequest, JsonObject, JsonValue, ProductCommitResult } from "@crewbeelab/waggle-sdk/contracts";
import type { AgentRunRecord, HoneydoProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { nowIso } from "../../shared/time";

export interface ReportProductCommitOptions {
  productAuditRef?: string;
}

interface WaggleCommitMetadata {
  proposalId: string;
  confirmationId: string;
  projectId: string;
  runId: string;
  actorRef: string;
}

export async function reportProductCommitToWaggle(productStore: HoneydoProductStore, plan: AgentActionPlan, options: ReportProductCommitOptions = {}): Promise<void> {
  const run = plan.agentRunId ? productStore.agentRuns.get(plan.agentRunId) : undefined;
  const metadata = resolveWaggleCommitMetadata(plan, run);
  if (!metadata) return;

  const productCommit = buildProductCommitResult(plan, metadata, options.productAuditRef);
  const decision: ConfirmationDecisionRequest = {
    decision: "approve",
    confirmedBy: metadata.actorRef,
    decidedBy: metadata.actorRef,
    metadata: toJsonObject({
      productCommit,
      committedEffects: buildCommittedEffects(plan.actions),
      honeydoActionPlanId: plan.id,
      source: "honeydo_product_backend",
    }),
  };

  const token = process.env.WAGGLE_TOKEN ?? process.env.WAGGLE_SERVICE_TOKEN;
  if (!token) {
    appendProductCommitEvent(productStore, run, "product_commit.report_skipped", { reason: "Waggle service token not configured", confirmationId: metadata.confirmationId, productCommit: toJsonObject(productCommit) });
    return;
  }

  try {
    const client = createWaggleClient({
      baseUrl: process.env.WAGGLE_URL ?? process.env.WAGGLE_BASE_URL ?? "http://127.0.0.1:8787",
      auth: { type: "bearer", token },
      userAgent: "honeydo-api/waggle-sdk-product-commit",
    });
    await client.confirmations.decide(metadata.confirmationId, decision);
    appendProductCommitEvent(productStore, run, "product_commit.reported", { confirmationId: metadata.confirmationId, productCommit: toJsonObject(productCommit) });
  } catch (error) {
    appendProductCommitEvent(productStore, run, "product_commit.report_failed", { confirmationId: metadata.confirmationId, productCommit: toJsonObject(productCommit), message: error instanceof Error ? error.message : String(error) });
  }
}

function resolveWaggleCommitMetadata(plan: AgentActionPlan, run: AgentRunRecord | undefined): WaggleCommitMetadata | undefined {
  const actionPayload = firstActionPayload(plan);
  const proposalId = readString(actionPayload, "proposalId");
  const confirmationId = readString(actionPayload, "confirmationId") ?? readString(actionPayload, "waggleConfirmationId");
  const projectId = readString(actionPayload, "projectId") ?? readString(actionPayload, "waggleProjectId") ?? readString(run?.context, "waggleProjectId");
  const runId = run?.waggleRunId ?? readString(actionPayload, "waggleRunId") ?? readString(actionPayload, "runId") ?? run?.id;
  const actorRef = run?.actorUserId ? `user:${run.actorUserId}` : readString(actionPayload, "actorRef") ?? "user:unknown";
  if (!proposalId || !confirmationId || !projectId || !runId) return undefined;
  return { proposalId, confirmationId, projectId, runId, actorRef };
}

function buildProductCommitResult(plan: AgentActionPlan, metadata: WaggleCommitMetadata, productAuditRef?: string): ProductCommitResult {
  const status = resolveCommitStatus(plan.actions);
  const committedEffects = buildCommittedEffects(plan.actions);
  return {
    proposalId: metadata.proposalId,
    confirmationId: metadata.confirmationId,
    projectId: metadata.projectId,
    runId: metadata.runId,
    productCommitId: `honeydo:${plan.id}:${plan.executedAt ?? nowIso()}`,
    status,
    commitSummary: plan.summary,
    productAuditRef: productAuditRef ?? `honeydo:action-plan:${plan.id}`,
    committedAt: plan.executedAt ?? nowIso(),
    payloadHash: hashJson({ planId: plan.id, status, committedEffects }),
  };
}

function resolveCommitStatus(actions: AgentAction[]): ProductCommitResult["status"] {
  const executedCount = actions.filter((action) => action.status === "executed").length;
  const failedCount = actions.filter((action) => action.status === "failed").length;
  if (failedCount === 0) return "committed";
  if (executedCount > 0) return "partially_committed";
  return "failed";
}

function buildCommittedEffects(actions: AgentAction[]): JsonObject[] {
  return actions.map((action) => toJsonObject({
    effectId: action.id,
    objectType: objectTypeForAction(action.type),
    objectRef: readResultRef(action),
    operation: operationForAction(action.type),
    status: action.status,
    error: action.error,
  }));
}

function objectTypeForAction(type: AgentAction["type"]): string {
  if (type === "create_doc" || type === "update_doc" || type === "link_doc" || type === "unlink_doc") return "doc";
  return "todo";
}

function operationForAction(type: AgentAction["type"]): "create" | "update" | "delete" {
  if (type === "create_todo" || type === "create_doc") return "create";
  if (type === "delete_todo" || type === "archive_todo") return "delete";
  return "update";
}

function readResultRef(action: AgentAction): string | undefined {
  const result = action.result;
  return readString(result, "todoId") ?? readString(result, "docId") ?? action.targetId;
}

function firstActionPayload(plan: AgentActionPlan): Record<string, unknown> | undefined {
  return plan.actions.find((action) => action.payload)?.payload;
}

function appendProductCommitEvent(productStore: HoneydoProductStore, run: AgentRunRecord | undefined, eventType: string, payload: JsonObject): void {
  if (!run) return;
  const id = createTimestampedId("agent_run_event");
  productStore.agentRunEvents.set(id, {
    id,
    workspaceId: run.workspaceId,
    agentRunId: run.id,
    eventType,
    payload,
    createdAt: nowIso(),
  });
}

function readString(value: Record<string, unknown> | undefined, key: string): string | undefined {
  const candidate = value?.[key];
  return typeof candidate === "string" && candidate.trim() ? candidate : undefined;
}

function hashJson(value: unknown): string {
  return `sha256:${createHash("sha256").update(JSON.stringify(value)).digest("hex")}`;
}

function toJsonObject(value: unknown): JsonObject {
  return JSON.parse(JSON.stringify(value)) as Record<string, JsonValue>;
}
