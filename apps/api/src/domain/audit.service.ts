import type { AuditEventRecord, HoneydoProductStore } from "../product-store/product-store";
import { createTimestampedId } from "../shared/ids";
import { nowIso } from "../shared/time";

export interface AppendAuditEventInput {
  workspaceId: string;
  actorType?: AuditEventRecord["actorType"];
  eventType: string;
  targetType?: string;
  targetId?: string;
  payload?: Record<string, unknown>;
  createdAt?: string;
}

export function appendAuditEvent(productStore: HoneydoProductStore, input: AppendAuditEventInput): AuditEventRecord {
  const event: AuditEventRecord = {
    id: createTimestampedId("audit"),
    workspaceId: input.workspaceId,
    actorType: input.actorType ?? "user",
    eventType: input.eventType,
    targetType: input.targetType,
    targetId: input.targetId,
    payload: input.payload,
    createdAt: input.createdAt ?? nowIso(),
  };
  productStore.auditLogs.set(event.id, event);
  return event;
}
