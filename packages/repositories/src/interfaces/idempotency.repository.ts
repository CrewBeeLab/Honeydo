import type { RepositoryWriteContext, WorkspaceScope } from "./common";

export type IdempotencyClaimStatus = "claimed" | "duplicate";

export interface IdempotencyClaimResult {
  status: IdempotencyClaimStatus;
  existingResourceId?: string;
}

export interface IdempotencyRepository {
  claim(context: RepositoryWriteContext, key: string, ttlSeconds?: number): Promise<IdempotencyClaimResult>;
  markCompleted(context: RepositoryWriteContext, key: string, resourceId: string): Promise<void>;
  get(scope: WorkspaceScope, key: string): Promise<IdempotencyClaimResult | undefined>;
}
