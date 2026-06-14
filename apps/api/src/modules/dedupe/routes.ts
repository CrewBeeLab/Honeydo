import type { FastifyInstance } from "fastify";
import type { DedupeCandidateInput } from "../../domain/todo-dedupe-contract";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { findTodoDuplicateMatchesWithSemanticFallback } from "../../domain/dedupe.service";
import { getWorkspaceId } from "../../shared/request-context";
import { readAgentBehaviorSettingsFromStore } from "../settings/settings-state";

export function registerDedupeRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.post("/check", async (request) => {
    const workspaceId = getWorkspaceId(request);
    const body = request.body as { candidate?: DedupeCandidateInput };
    const matches = await findTodoDuplicateMatchesWithSemanticFallback(productStore, body.candidate ?? {}, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    return { matches };
  });
}
