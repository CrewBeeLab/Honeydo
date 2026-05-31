import type { FastifyInstance } from "fastify";
import { HONEYDO_AGENT_PACKAGE_IDS, HONEYDO_AGENT_TOOL_NAMES, HONEYDO_CAP_TOOL_ALIASES } from "../../internal-agent-tools/tool-names";
import { listReceivedWaggleEvents } from "../waggle-callbacks/routes";
import type { HoneydoProductStore } from "../../product-store/product-store";
import { apiError } from "../../shared/errors";

export function registerDevRoutes(app: FastifyInstance, productStore: HoneydoProductStore): void {
  app.addHook("preHandler", async (request, reply) => {
    if (process.env.NODE_ENV === "production" && process.env.HONEYDO_DEV_MODE !== "true") {
      reply.status(404).send(apiError("DEV_MODE_DISABLED", "Developer API is disabled"));
      return reply;
    }

    const expectedToken = process.env.HONEYDO_DEV_TOKEN;
    if (!expectedToken) return;
    const authorizationHeader = request.headers.authorization;
    const authorization = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
    if (token !== expectedToken) {
      reply.status(401).send(apiError("UNAUTHORIZED", "Invalid Developer Mode token"));
      return reply;
    }
  });

  app.get("/product-integration/honeydo", async () => {
    return {
      id: "honeydo",
      packagePaths: HONEYDO_AGENT_PACKAGE_IDS.map((id) => `agent/packages/${id}/package.yaml`),
      productIntegrationPath: "agent/product-integrations/honeydo/product-integration.yaml",
      capSchemaVersion: "0.2",
      waggleManifestTarget: "waggle.agent-manifest/v0.6",
      promptVisibility: "redacted",
    };
  });

  app.get("/agent-packages", async () => {
    return {
      items: HONEYDO_AGENT_PACKAGE_IDS.map((id) => ({
        id,
        packagePath: `agent/packages/${id}/package.yaml`,
        productIntegrationId: "honeydo",
        promptVisibility: "redacted",
      })),
    };
  });

  app.get("/tools", async () => {
    return { items: HONEYDO_CAP_TOOL_ALIASES, providerTools: HONEYDO_AGENT_TOOL_NAMES };
  });

  app.get("/runs", async () => {
    return { items: listReceivedWaggleEvents() };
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
