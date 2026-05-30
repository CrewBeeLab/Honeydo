import type { IdempotencyKeyRecord, PlanBeeProductStore } from "../product-store/product-store";
import { nowIso } from "./time";

export interface ClaimIdempotencyMetadata {
  workspaceId: string;
  agentRunId?: string;
  toolCallId?: string;
  actionPlanId?: string;
}

export function claimIdempotencyKey(productStore: PlanBeeProductStore, key: string | undefined, metadata: ClaimIdempotencyMetadata): boolean {
  if (!key) return true;
  if (productStore.idempotencyKeys.has(key)) return false;
  const now = nowIso();
  const record: IdempotencyKeyRecord = {
    key,
    workspaceId: metadata.workspaceId,
    status: "claimed",
    agentRunId: metadata.agentRunId,
    toolCallId: metadata.toolCallId,
    actionPlanId: metadata.actionPlanId,
    createdAt: now,
    expiresAt: new Date(new Date(now).getTime() + 24 * 60 * 60 * 1000).toISOString(),
  };
  productStore.idempotencyKeys.set(key, record);
  return true;
}

export function markIdempotencyKeyCompleted(productStore: PlanBeeProductStore, key: string | undefined, response?: Record<string, unknown>): void {
  if (!key) return;
  const existing = productStore.idempotencyKeys.get(key);
  if (!existing) return;
  productStore.idempotencyKeys.set(key, { ...existing, status: "completed", response, completedAt: nowIso() });
}

export function markIdempotencyKeyFailed(productStore: PlanBeeProductStore, key: string | undefined, response?: Record<string, unknown>): void {
  if (!key) return;
  const existing = productStore.idempotencyKeys.get(key);
  if (!existing) return;
  productStore.idempotencyKeys.set(key, { ...existing, status: "failed", response, completedAt: nowIso() });
}
