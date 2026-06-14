import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Fastify from "fastify";
import { registerWebAppRoutes } from "./web-app-routes";

const previousWebDistDir = process.env.HONEYDO_WEB_DIST_DIR;
const previousServeWeb = process.env.HONEYDO_SERVE_WEB;
const webDistRoot = await mkdtemp(join(tmpdir(), "honeydo-web-dist-"));

try {
  await mkdir(join(webDistRoot, "assets"));
  await writeFile(join(webDistRoot, "index.html"), "<html><body>Honeydo app shell</body></html>", "utf8");
  await writeFile(join(webDistRoot, "assets", "app.js"), "console.log('honeydo')", "utf8");
  process.env.HONEYDO_WEB_DIST_DIR = webDistRoot;
  process.env.HONEYDO_SERVE_WEB = "true";

  const app = Fastify({ logger: false });
  registerWebAppRoutes(app);
  await app.ready();

  const rootResponse = await app.inject({ method: "GET", url: "/" });
  assert.equal(rootResponse.statusCode, 200);
  assert.match(rootResponse.headers["content-type"] as string, /text\/html/);
  assert.match(rootResponse.body, /Honeydo app shell/);

  const spaFallbackResponse = await app.inject({ method: "GET", url: "/todos/active" });
  assert.equal(spaFallbackResponse.statusCode, 200);
  assert.match(spaFallbackResponse.body, /Honeydo app shell/);

  const assetResponse = await app.inject({ method: "GET", url: "/assets/app.js" });
  assert.equal(assetResponse.statusCode, 200);
  assert.match(assetResponse.headers["content-type"] as string, /text\/javascript/);
  assert.match(assetResponse.body, /honeydo/);

  const apiPathResponse = await app.inject({ method: "GET", url: "/api/v1/todos" });
  assert.equal(apiPathResponse.statusCode, 404);
  assert.deepEqual(apiPathResponse.json(), { error: "Not Found" });

  await app.close();
} finally {
  if (previousWebDistDir === undefined) delete process.env.HONEYDO_WEB_DIST_DIR;
  else process.env.HONEYDO_WEB_DIST_DIR = previousWebDistDir;
  if (previousServeWeb === undefined) delete process.env.HONEYDO_SERVE_WEB;
  else process.env.HONEYDO_SERVE_WEB = previousServeWeb;
  await rm(webDistRoot, { recursive: true, force: true });
}

const missingDistApp = Fastify({ logger: false });
process.env.HONEYDO_WEB_DIST_DIR = join(webDistRoot, "missing");
process.env.HONEYDO_SERVE_WEB = "true";
try {
  registerWebAppRoutes(missingDistApp);
  await missingDistApp.ready();
  const missingDistResponse = await missingDistApp.inject({ method: "GET", url: "/" });
  assert.equal(missingDistResponse.statusCode, 404);
  assert.deepEqual(missingDistResponse.json(), { error: "Honeydo web build not found" });
  await missingDistApp.close();
} finally {
  if (previousWebDistDir === undefined) delete process.env.HONEYDO_WEB_DIST_DIR;
  else process.env.HONEYDO_WEB_DIST_DIR = previousWebDistDir;
  if (previousServeWeb === undefined) delete process.env.HONEYDO_SERVE_WEB;
  else process.env.HONEYDO_SERVE_WEB = previousServeWeb;
}

const disabledWebApp = Fastify({ logger: false });
process.env.HONEYDO_WEB_DIST_DIR = webDistRoot;
process.env.HONEYDO_SERVE_WEB = "false";
try {
  registerWebAppRoutes(disabledWebApp);
  await disabledWebApp.ready();
  const disabledWebResponse = await disabledWebApp.inject({ method: "GET", url: "/" });
  assert.equal(disabledWebResponse.statusCode, 404);
  await disabledWebApp.close();
} finally {
  if (previousWebDistDir === undefined) delete process.env.HONEYDO_WEB_DIST_DIR;
  else process.env.HONEYDO_WEB_DIST_DIR = previousWebDistDir;
  if (previousServeWeb === undefined) delete process.env.HONEYDO_SERVE_WEB;
  else process.env.HONEYDO_SERVE_WEB = previousServeWeb;
}

console.log("web-app-routes.test passed");
