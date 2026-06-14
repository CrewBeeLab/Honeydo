import assert from "node:assert/strict";
import { createInMemoryProductStore } from "../product-store/in-memory-product-store";

const originalNodeEnv = process.env.NODE_ENV;
const originalProviderToken = process.env.HONEYDO_WAGGLE_PROVIDER_TOKEN;

process.env.NODE_ENV = "production";
delete process.env.HONEYDO_WAGGLE_PROVIDER_TOKEN;

const { buildApp } = await import("../app");

const app = buildApp(createInMemoryProductStore());
await app.ready();

const prefixedHealth = await app.inject({ method: "GET", url: "/waggle-provider/v1/health" });
assert.equal(prefixedHealth.statusCode, 200, "Provider health must stay unauthenticated for Waggle installation verification when mounted under its public prefix");
assert.equal(prefixedHealth.json<{ providerId: string }>().providerId, "honeydo");

const protectedEndpoint = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/capabilities/resolve",
  payload: {},
});
assert.equal(protectedEndpoint.statusCode, 503, "Non-health Provider endpoints still require token in production");

await app.close();
restoreEnv("NODE_ENV", originalNodeEnv);
restoreEnv("HONEYDO_WAGGLE_PROVIDER_TOKEN", originalProviderToken);

console.log("waggle provider health auth test passed");

function restoreEnv(key: "NODE_ENV" | "HONEYDO_WAGGLE_PROVIDER_TOKEN", value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
    return;
  }
  process.env[key] = value;
}
