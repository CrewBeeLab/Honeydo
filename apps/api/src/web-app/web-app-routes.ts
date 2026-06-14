import type { FastifyInstance } from "fastify";
import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const API_ROUTE_PREFIXES = ["/api/", "/internal/", "/waggle-provider/", "/dev/api/"];

export function registerWebAppRoutes(app: FastifyInstance): void {
  if (process.env.HONEYDO_SERVE_WEB === "false") return;
  const webDistRoot = resolve(process.env.HONEYDO_WEB_DIST_DIR ?? join(process.cwd(), "apps", "web", "dist"));

  app.get("/*", async (request, reply) => {
    const requestPath = new URL(request.url, "http://honeydo.local").pathname;
    if (isApiRoutePath(requestPath)) return reply.code(404).send({ error: "Not Found" });
    if (!existsSync(webDistRoot)) return reply.code(404).send({ error: "Honeydo web build not found" });

    const staticFilePath = await resolveWebAppFile(webDistRoot, requestPath);
    if (!staticFilePath) return reply.code(404).send({ error: "Not Found" });
    reply.header("Content-Type", webContentType(staticFilePath));
    return reply.send(createReadStream(staticFilePath));
  });
}

function isApiRoutePath(requestPath: string): boolean {
  return API_ROUTE_PREFIXES.some((prefix) => requestPath.startsWith(prefix));
}

async function resolveWebAppFile(webDistRoot: string, requestPath: string): Promise<string | null> {
  const relativeRequestPath = decodeURIComponent(requestPath).replace(/^\/+/, "");
  const candidatePath = normalize(join(webDistRoot, relativeRequestPath));
  if (!candidatePath.startsWith(`${webDistRoot}${sep}`) && candidatePath !== webDistRoot) return null;
  const directFilePath = await existingFile(candidatePath);
  if (directFilePath) return directFilePath;
  return existingFile(join(webDistRoot, "index.html"));
}

async function existingFile(filePath: string): Promise<string | null> {
  try {
    return (await stat(filePath)).isFile() ? filePath : null;
  } catch {
    return null;
  }
}

function webContentType(filePath: string): string {
  const contentTypesByExtension: Record<string, string> = {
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
  return contentTypesByExtension[extname(filePath).toLowerCase()] ?? "application/octet-stream";
}
