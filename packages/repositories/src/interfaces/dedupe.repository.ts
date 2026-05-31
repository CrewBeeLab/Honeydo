import type { DuplicateMatch, TodoCandidate } from "@honeydo/shared";
import type { RepositoryWriteContext, WorkspaceScope } from "./common";

export interface DedupeCheckInput extends WorkspaceScope {
  candidate: TodoCandidate;
  threshold?: number;
}

export interface DedupeDecisionInput extends RepositoryWriteContext {
  matchId: string;
  decision: "skip" | "merge" | "create_new" | "ask_user";
}

export interface DedupeRepository {
  check(input: DedupeCheckInput): Promise<DuplicateMatch[]>;
  recordMatches(context: RepositoryWriteContext, candidate: TodoCandidate, matches: DuplicateMatch[]): Promise<void>;
  recordDecision(input: DedupeDecisionInput): Promise<void>;
}
