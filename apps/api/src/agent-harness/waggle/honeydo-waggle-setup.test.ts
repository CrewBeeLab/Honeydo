import assert from "node:assert/strict";
import { buildHoneydoProviderInstallationRequest } from "./honeydo-waggle-setup";

const originalToken = process.env.HONEYDO_WAGGLE_PROVIDER_TOKEN;
const originalAuthRef = process.env.HONEYDO_WAGGLE_PROVIDER_AUTH_REF;

delete process.env.HONEYDO_WAGGLE_PROVIDER_TOKEN;
delete process.env.HONEYDO_WAGGLE_PROVIDER_AUTH_REF;

const localRequest = buildHoneydoProviderInstallationRequest("default", "http://host.docker.internal:3000/waggle-provider/v1");
assert.equal(localRequest.providerId, "honeydo");
assert.equal(localRequest.authRef, "env://unused");
assert.equal(localRequest.transport.auth.mode, "none");
assert.equal(localRequest.transport.baseUrl, "http://host.docker.internal:3000/waggle-provider/v1");

process.env.HONEYDO_WAGGLE_PROVIDER_TOKEN = "provider-token";
delete process.env.HONEYDO_WAGGLE_PROVIDER_AUTH_REF;

const tokenRequest = buildHoneydoProviderInstallationRequest("tenant_a", "https://honeydo.example/waggle-provider/v1");
assert.equal(tokenRequest.authRef, "env://HONEYDO_WAGGLE_PROVIDER_TOKEN");
assert.equal(tokenRequest.transport.auth.mode, "service_token");
assert.equal(tokenRequest.transport.auth.credentialScope, "provider_transport_only");

process.env.HONEYDO_WAGGLE_PROVIDER_AUTH_REF = "secret://env/WAGGLE_PROVIDER_TOKEN";

const customAuthRefRequest = buildHoneydoProviderInstallationRequest("tenant_b", "https://honeydo.example/waggle-provider/v1");
assert.equal(customAuthRefRequest.authRef, "secret://env/WAGGLE_PROVIDER_TOKEN");

restoreEnv("HONEYDO_WAGGLE_PROVIDER_TOKEN", originalToken);
restoreEnv("HONEYDO_WAGGLE_PROVIDER_AUTH_REF", originalAuthRef);

console.log("honeydo waggle setup test passed");

function restoreEnv(key: "HONEYDO_WAGGLE_PROVIDER_TOKEN" | "HONEYDO_WAGGLE_PROVIDER_AUTH_REF", value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
    return;
  }
  process.env[key] = value;
}
