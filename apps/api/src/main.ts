import Fastify, { type FastifyInstance } from "fastify";
import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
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
import { createPrismaProductStore } from "./product-store/prisma-product-store";
import type { HoneydoProductStore } from "./product-store/product-store";
import { requireAppAuth } from "./shared/request-context";

const port = Number(process.env.HONEYDO_APP_PORT ?? process.env.HONEYDO_API_PORT ?? 4000);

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

function registerWebAppRoutes(app: FastifyInstance): void {
  if (process.env.HONEYDO_SERVE_WEB === "false") return;
  const webRoot = resolve(process.env.HONEYDO_WEB_DIST_DIR ?? join(process.cwd(), "apps", "web", "dist"));

  app.get("/*", async (request, reply) => {
    const requestPath = new URL(request.url, "http://honeydo.local").pathname;
    if (isApiPath(requestPath)) return reply.code(404).send({ error: "Not Found" });
    if (!existsSync(webRoot)) return reply.code(404).send({ error: "Honeydo web build not found" });

    const filePath = await resolveStaticFile(webRoot, requestPath);
    if (!filePath) return reply.code(404).send({ error: "Not Found" });
    reply.header("Content-Type", contentType(filePath));
    return reply.send(createReadStream(filePath));
  });
}

function isApiPath(requestPath: string): boolean {
  return ["/api/", "/internal/", "/waggle-provider/", "/dev/api/"].some((prefix) => requestPath.startsWith(prefix));
}

async function resolveStaticFile(webRoot: string, requestPath: string): Promise<string | null> {
  const relativePath = decodeURIComponent(requestPath).replace(/^\/+/, "");
  const candidate = normalize(join(webRoot, relativePath));
  if (!candidate.startsWith(`${webRoot}${sep}`) && candidate !== webRoot) return null;
  const directFile = await existingFile(candidate);
  if (directFile) return directFile;
  return existingFile(join(webRoot, "index.html"));
}

async function existingFile(filePath: string): Promise<string | null> {
  try {
    return (await stat(filePath)).isFile() ? filePath : null;
  } catch {
    return null;
  }
}

function contentType(filePath: string): string {
  const types: Record<string, string> = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
  };
  return types[extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

async function createRuntimeProductStore(): Promise<HoneydoProductStore> {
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
