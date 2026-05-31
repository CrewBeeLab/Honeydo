import type { DedupeDecisionRecord } from "@honeydo/shared";
import type { AgentPlannedAction, DuplicateMatch, ExtractionCandidate } from "./types";
import type { CandidateDraftPatch } from "@/components/product/agent/TodoCandidateCard";

export function applyCandidatePatch(candidate: ExtractionCandidate, patch: CandidateDraftPatch): ExtractionCandidate {
  return {
    ...candidate,
    title: patch.title ?? candidate.title,
    description: patch.description ?? candidate.description,
    priorityGuess: patch.priorityCode ? { id: `priority_${patch.priorityCode}`, code: patch.priorityCode, name: patch.priorityCode, rank: priorityRank(patch.priorityCode) } : candidate.priorityGuess,
    typeGuess: patch.typeName !== undefined ? { id: `type_${patch.typeName.trim() || "整理"}`, name: patch.typeName.trim() || "整理" } : candidate.typeGuess,
    dueAt: patch.dueAt !== undefined ? patch.dueAt || undefined : candidate.dueAt,
  };
}

export function rebuildCreateTodoActions(existingActions: AgentPlannedAction[], candidates: ExtractionCandidate[], duplicates: DuplicateMatch[], decisions: Record<string, "skip" | "create_new">, candidateDecisions: Record<string, "create" | "skip">, sourceSessionId: string): AgentPlannedAction[] {
  const preservedActions = existingActions.filter((action) => action.type !== "create_todo");
  const createActions = candidates
    .filter((candidate) => shouldCreateCandidate(candidate, duplicates, decisions, candidateDecisions))
    .map((candidate) => buildCreateTodoAction(candidate, existingActions, sourceSessionId));
  return [...preservedActions, ...createActions];
}

export function getSkippedDuplicates(duplicates: DuplicateMatch[], decisions: Record<string, "skip" | "create_new">): DuplicateMatch[] {
  return duplicates.filter((duplicate) => decisions[getDuplicateDecisionKey(duplicate)] !== "create_new");
}

export function getDuplicateDecisionKey(duplicate: DuplicateMatch): string {
  return duplicate.candidateId ?? `${duplicate.candidateTitle}:${duplicate.existingTodoId ?? duplicate.existingTitle}`;
}

export function buildDedupeDecisionRecords(actionPlanId: string, duplicates: DuplicateMatch[], decisions: Record<string, "skip" | "create_new">): DedupeDecisionRecord[] {
  return duplicates.flatMap((duplicate) => {
    const decision = decisions[getDuplicateDecisionKey(duplicate)];
    if (!decision) return [];
    return [{
      id: `dedupe_decision_${actionPlanId}_${getDuplicateDecisionKey(duplicate).replace(/[^a-zA-Z0-9_-]/g, "_")}`,
      candidateId: duplicate.candidateId,
      candidateTitle: duplicate.candidateTitle,
      existingTodoId: duplicate.existingTodoId,
      existingTitle: duplicate.existingTitle,
      similarity: duplicate.similarity,
      reason: duplicate.reason,
      matchedFields: duplicate.matchedFields,
      decision,
      actionPlanId,
      decidedAt: new Date().toISOString(),
    }];
  });
}

function shouldCreateCandidate(candidate: ExtractionCandidate, duplicates: DuplicateMatch[], decisions: Record<string, "skip" | "create_new">, candidateDecisions: Record<string, "create" | "skip">): boolean {
  if (candidateDecisions[candidate.id] === "skip") return false;
  const candidateDuplicates = getDuplicatesForCandidate(candidate, duplicates);
  if (candidateDuplicates.length === 0) return true;
  return candidateDuplicates.some((duplicate) => decisions[getDuplicateDecisionKey(duplicate)] === "create_new");
}

function buildCreateTodoAction(candidate: ExtractionCandidate, existingActions: AgentPlannedAction[], sourceSessionId: string): AgentPlannedAction {
  const existingAction = findExistingCreateAction(candidate, existingActions);
  const priorityCode = toPriorityCode(candidate.priorityGuess?.code);
  const typeName = candidate.typeGuess?.name?.trim() || "整理";
  return {
    id: existingAction?.id ?? createLocalActionId(candidate.id),
    type: "create_todo",
    previewText: `新增：${candidate.title.trim()}`,
    payload: {
      candidateId: candidate.id,
      title: candidate.title.trim(),
      description: candidate.description?.trim() || undefined,
      priority: priorityCode,
      type: typeName,
      dueAt: candidate.dueAt,
      sourceRawText: candidate.rawText,
      sourceSessionId,
    },
    requiresReview: false,
    status: "pending",
  };
}

function getDuplicatesForCandidate(candidate: ExtractionCandidate, duplicates: DuplicateMatch[]): DuplicateMatch[] {
  return duplicates.filter((duplicate) => duplicate.candidateId === candidate.id || duplicate.candidateTitle === candidate.title);
}

function findExistingCreateAction(candidate: ExtractionCandidate, actions: AgentPlannedAction[]): AgentPlannedAction | undefined {
  return actions.find((action) => action.type === "create_todo" && (action.payload?.candidateId === candidate.id || action.payload?.title === candidate.title || action.previewText === `新增：${candidate.title}`));
}

function toPriorityCode(value: string | undefined): "P1" | "P2" | "P3" | "P4" {
  if (value === "P1" || value === "P2" || value === "P3" || value === "P4") return value;
  return "P3";
}

function priorityRank(priority: "P1" | "P2" | "P3" | "P4"): number {
  switch (priority) {
    case "P1": return 1;
    case "P2": return 2;
    case "P3": return 3;
    case "P4": return 4;
  }
}

function createLocalActionId(candidateId: string): string {
  return `action_local_${candidateId}_${Date.now()}`;
}
