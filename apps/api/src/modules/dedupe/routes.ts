import type { FastifyInstance } from "fastify";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { findTodoDuplicateMatches } from "../../domain/dedupe.service";
import { getWorkspaceId } from "../../shared/request-context";
import { readAgentBehaviorSettings } from "../settings/settings-state";

export function registerDedupeRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.post("/check", async (request) => {
    const body = request.body as { candidate?: { title?: string; description?: string; sourceRawText?: string } };
    const matches = findTodoDuplicateMatches(productStore, body.candidate ?? {}, { threshold: readAgentBehaviorSettings().dedupeThreshold, workspaceId: getWorkspaceId(request) });
    return { matches };
  });
}
