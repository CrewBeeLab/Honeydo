import type { TodoCandidate } from "@planbee/shared";
import { findTodoDuplicateMatches } from "../../domain/dedupe.service";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { readAgentBehaviorSettingsFromStore } from "../settings/settings-state";
import { extractTodoDueDate } from "./todo-message-parsers";

export function extractTodoCandidatesFromMessage(productStore: PlanBeeProductStore, workspaceIdOrText: string, maybeSourceRawText?: string): TodoCandidate[] {
  const workspaceId = maybeSourceRawText === undefined ? "default" : workspaceIdOrText;
  const sourceRawText = maybeSourceRawText ?? workspaceIdOrText;
  const lines = sourceRawText
    .split(/\r?\n|[；;]/)
    .map((line) => line.replace(/^\s*[-*•\d.、]+\s*/, "").trim())
    .filter(Boolean);
  const titles = (lines.length > 1 ? lines : [sourceRawText]).map((line) => line.slice(0, 80));

  return titles.slice(0, 8).map((title, index) => {
    const dueAt = extractTodoDueDate(sourceRawText);
    const duplicateMatches = findTodoDuplicateMatches(productStore, { title, description: sourceRawText, sourceRawText, dueAt }, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    return {
      id: `${createTimestampedId("candidate")}_${index}`,
      title,
      description: sourceRawText,
      priority: "P3",
      type: "整理",
      dueAt,
      sourceRawText,
      confidence: lines.length > 1 ? 0.78 : 0.72,
      duplicateMatches,
      status: duplicateMatches.length > 0 ? "duplicate" : "pending",
    };
  });
}
