import Fastify, { type FastifyInstance } from "fastify";
import { registerActionPlanRoutes } from "./modules/action-plans/routes";
import { registerAgentRoutes } from "./modules/agent/routes";
import { registerCouncilRoutes } from "./modules/council/routes";
import { registerDocsRoutes } from "./modules/docs/routes";
import { registerDedupeRoutes } from "./modules/dedupe/routes";
import { registerSettingsRoutes } from "./modules/settings/routes";
import { registerDevRoutes } from "./modules/dev/routes";
import { registerHarnessCallbacksRoutes } from "./modules/harness-callbacks/routes";
import { registerTodosRoutes } from "./modules/todos/routes";
import { registerInternalAgentToolsRoutes } from "./internal-agent-tools/routes";
import { createFileBackedProductStore } from "./product-store/file-product-store";
import { createInMemoryProductStore } from "./product-store/in-memory-product-store";
import { createPrismaProductStore } from "./product-store/prisma-product-store";
import type { PlanBeeProductStore } from "./product-store/product-store";
import { requireAppAuth } from "./shared/request-context";

const port = Number(process.env.PLANBEE_API_PORT ?? 4000);

export function buildApp(productStore: PlanBeeProductStore = createFileBackedProductStore()): FastifyInstance {
  const app = Fastify({ logger: true, bodyLimit: 2 * 1024 * 1024 });

  app.get("/health", async () => ({ status: "ok", service: "planbee-api" }));

  app.addHook("preHandler", async (request, reply) => {
    if (request.url.startsWith("/health") || request.url.startsWith("/internal/") || request.url.startsWith("/dev/")) return;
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
  app.register(async (routes) => registerHarnessCallbacksRoutes(routes, productStore), { prefix: "/internal/harness-callbacks/v1" });
  app.register(async (routes) => registerDevRoutes(routes, productStore), { prefix: "/dev/api/v1" });

  return app;
}

async function createRuntimeProductStore(): Promise<PlanBeeProductStore> {
  if (process.env.PLANBEE_DEV_IN_MEMORY === "true") return createInMemoryProductStore();
  if (process.env.PLANBEE_STORE === "file") return createFileBackedProductStore();
  return createPrismaProductStore();
}

const app = process.env.NODE_ENV !== "test" ? buildApp(await createRuntimeProductStore()) : undefined;

if (app) {
  app.listen({ port, host: "0.0.0.0" }).catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
}

export { app };
