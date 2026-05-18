import type { FastifyInstance } from "fastify";
import { PLANBEE_AGENT_PACKAGE_IDS, PLANBEE_AGENT_TOOL_NAMES, PLANBEE_CAP_TOOL_ALIASES } from "../../internal-agent-tools/tool-names";
import { listReceivedBeeLoopEvents } from "../harness-callbacks/routes";
import type { PlanBeeProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";

export function registerDevRoutes(app: FastifyInstance, productStore: PlanBeeProductStore): void {
  app.addHook("preHandler", async (request, reply) => {
    if (process.env.NODE_ENV === "production" && process.env.PLANBEE_DEV_MODE !== "true") {
      reply.status(404).send(apiError("DEV_MODE_DISABLED", "Developer API is disabled"));
      return reply;
    }

    const expectedToken = process.env.PLANBEE_DEV_TOKEN;
    if (!expectedToken) return;
    const authorizationHeader = request.headers.authorization;
    const authorization = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
    if (token !== expectedToken) {
      reply.status(401).send(apiError("UNAUTHORIZED", "Invalid Developer Mode token"));
      return reply;
    }
  });

  app.get("/product-integration/planbee", async () => {
    return {
      id: "planbee",
      packagePaths: PLANBEE_AGENT_PACKAGE_IDS.map((id) => `agent/packages/${id}/package.yaml`),
      productIntegrationPath: "agent/product-integrations/planbee/product-integration.yaml",
      capSchemaVersion: "0.2",
      beeloopManifestTarget: "beeloop.agent-manifest/v0.5",
      promptVisibility: "redacted",
    };
  });

  app.get("/agent-packages", async () => {
    return {
      items: PLANBEE_AGENT_PACKAGE_IDS.map((id) => ({
        id,
        packagePath: `agent/packages/${id}/package.yaml`,
        productIntegrationId: "planbee",
        promptVisibility: "redacted",
      })),
    };
  });

  app.get("/tools", async () => {
    return { items: PLANBEE_CAP_TOOL_ALIASES, providerTools: PLANBEE_AGENT_TOOL_NAMES };
  });

  app.get("/runs", async () => {
    return { items: listReceivedBeeLoopEvents() };
  });

  app.get("/action-plans/:planId/trace", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const plan = productStore.actionPlans.get(planId);
    if (!plan) {
      reply.status(404).send(apiError("ACTION_PLAN_NOT_FOUND", "ActionPlan not found"));
      return;
    }
    return { plan, prompt: "redacted", toolCalls: "redacted" };
  });
}
