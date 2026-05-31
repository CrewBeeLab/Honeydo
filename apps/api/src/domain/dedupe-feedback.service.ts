import { createHash } from "node:crypto";
import type { DedupeDecisionRecord } from "@honeydo/shared";
import type { DedupeFeedbackRecord, HoneydoProductStore } from "../product-store/product-store";
import { nowIso } from "../shared/time";

export function recordDedupeDecisions(productStore: HoneydoProductStore, workspaceId: string, decisions: DedupeDecisionRecord[]): DedupeFeedbackRecord[] {
  return decisions.map((decision) => {
    const candidateTitle = typeof decision.candidateTitle === "string" && decision.candidateTitle.trim() ? decision.candidateTitle : decision.candidateId ?? "unknown candidate";
    const decidedAt = typeof decision.decidedAt === "string" ? decision.decidedAt : nowIso();
    const record: DedupeFeedbackRecord = {
      id: decision.id,
      workspaceId,
      candidateHash: hashCandidate(decision.candidateId ?? candidateTitle),
      candidatePayload: {
        candidateId: decision.candidateId,
        candidateTitle,
        existingTitle: decision.existingTitle,
      },
      existingTodoId: decision.existingTodoId,
      similarity: decision.similarity,
      reason: decision.reason,
      matchedFields: decision.matchedFields ?? [],
      suggestedAction: decision.decision === "skip" ? "skip" : decision.decision === "create_new" ? "create_new" : "ask_user",
      userDecision: decision.decision,
      actionPlanId: decision.actionPlanId,
      createdAt: decidedAt,
      decidedAt,
    };
    productStore.dedupeFeedback.set(record.id, record);
    return record;
  });
}

function hashCandidate(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}
