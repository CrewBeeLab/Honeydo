import type { FastifyInstance } from "fastify";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { findTodoDuplicateMatchesWithSemanticFallback } from "../../domain/dedupe.service";
import { getWorkspaceId } from "../../shared/request-context";
import { readAgentBehaviorSettingsFromStore } from "../settings/settings-state";

export function registerDedupeRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.post("/check", async (request) => {
    const workspaceId = getWorkspaceId(request);
    const body = request.body as { candidate?: { title?: string; description?: string; sourceRawText?: string; dueAt?: string; priority?: string; type?: string; links?: Array<{ title?: string; url?: string }> } };
    const matches = await findTodoDuplicateMatchesWithSemanticFallback(productStore, body.candidate ?? {}, { threshold: readAgentBehaviorSettingsFromStore(productStore, workspaceId).dedupeThreshold, workspaceId });
    return { matches };
  });
}
