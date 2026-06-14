import Fastify, { type FastifyInstance } from "fastify";
import { registerActionPlanRoutes } from "./modules/action-plans/routes";
import { registerAgentRoutes } from "./modules/agent/routes";
import { registerCouncilRoutes } from "./modules/council/routes";
import { registerDocsRoutes } from "./modules/docs/routes";
import { registerDedupeRoutes } from "./modules/dedupe/routes";
import { registerSettingsRoutes } from "./modules/settings/routes";
import { registerDevRoutes } from "./modules/dev/routes";
import { registerWaggleCallbacksRoutes } from "./modules/waggle-callbacks/routes";
import { registerTodosRoutes } from "./modules/todos/routes";
import { registerInternalAgentToolsRoutes } from "./internal-agent-tools/routes";
import { registerWaggleProviderRoutes } from "./waggle-provider/routes";
import type { HoneydoProductStore } from "./product-store/product-store";
import { requireAppAuth } from "./shared/request-context";
import { registerWebAppRoutes } from "./web-app/web-app-routes";

export function buildApp(productStore: HoneydoProductStore): FastifyInstance {
  const app = Fastify({ logger: true, bodyLimit: 2 * 1024 * 1024 });

  app.get("/health", async () => ({ status: "ok", service: "honeydo" }));

  app.addHook("preHandler", async (request, reply) => {
    if (request.url.startsWith("/health") || request.url.startsWith("/internal/") || request.url.startsWith("/dev/") || request.url.startsWith("/waggle-provider/")) return;
    if (!requireAppAuth(request, reply)) return reply;
  });

  app.addHook("onResponse", async () => {
    await productStore.flush?.();
  });

  app.addHook("onClose", async () => {
    await productStore.close?.();
  });

  app.register(async (routes) => registerTodosRoutes(routes, productStore), { prefix: "/api/v1/todos" });
  app.register(async (routes) => registerDocsRoutes(routes, productStore), { prefix: "/api/v1/docs" });
  app.register(async (routes) => registerDedupeRoutes(routes, productStore), { prefix: "/api/v1/dedupe" });
  app.register(async (routes) => registerAgentRoutes(routes, productStore), { prefix: "/api/v1/agent" });
  app.register(async (routes) => registerActionPlanRoutes(routes, productStore), { prefix: "/api/v1/agent/action-plans" });
  app.register(async (routes) => registerCouncilRoutes(routes, productStore), { prefix: "/api/v1/council" });
  app.register(async (routes) => registerSettingsRoutes(routes, productStore), { prefix: "/api/v1/settings" });
  app.register(async (routes) => registerInternalAgentToolsRoutes(routes, productStore), { prefix: "/internal/agent-tools/v1" });
  app.register(async (routes) => registerWaggleCallbacksRoutes(routes, productStore), { prefix: "/internal/waggle-callbacks/v1" });
  app.register(async (routes) => registerWaggleProviderRoutes(routes, productStore), { prefix: "/waggle-provider/v1" });
  app.register(async (routes) => registerDevRoutes(routes, productStore), { prefix: "/dev/api/v1" });
  registerWebAppRoutes(app);

  return app;
}
