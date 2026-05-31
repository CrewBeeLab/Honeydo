import { exists, failIfIssues, pathFromRoot, readText, table, walkFiles, writeReport } from "./lib.mjs";

const issues = [];
const productIntegration = await readText("agent/product-integrations/planbee/product-integration.yaml");
const tools = await readText("agent/product-integrations/planbee/tools.yaml");
const agentRoutes = await readText("apps/api/src/modules/agent/routes.ts");
const waggleCallbacks = await readText("apps/api/src/modules/waggle-callbacks/routes.ts");
const harnessPort = await readText("apps/api/src/agent-harness/port/agent-harness-port.ts");
const harnessAdapter = await readText("apps/api/src/agent-harness/waggle/waggle-harness-adapter.ts");
const toolGuard = await readText("apps/api/src/internal-agent-tools/tool-request-guard.ts");

const packageYamlFiles = await walkFiles("agent/packages", (filePath) => filePath.endsWith("/package.yaml"));
const packagePolicyFiles = await walkFiles("agent/packages", (filePath) => filePath.endsWith("/policy.yaml"));

requireText(productIntegration, "schema: waggle.product-integration.v0.6", "ProductIntegration schema must match Waggle v0.6 contract.");
requireText(productIntegration, "tool_provider:", "ProductIntegration must define Tool Provider.");
requireText(productIntegration, "callback:", "ProductIntegration must define callback transport.");
requireText(productIntegration, "context_provider:", "ProductIntegration must define context provider.");
requireText(productIntegration, "confirmation:", "ProductIntegration must define product-owned confirmation bridge.");
requireText(productIntegration, "business_database_owner: product_backend", "ProductIntegration must keep business DB ownership in product backend.");
requireText(productIntegration, "X-Waggle-Run-Permission-Boundary-Id", "Tool Provider headers must include RunPermissionBoundary id.");

requireText(tools, "schema: cap.tools.v0.2", "Tool registry must use CAP tools schema.");
requireText(tools, "idempotency_required: true", "At least one write/proposal tool must declare idempotency.");
requireText(tools, "requires_confirmation: true", "Business effect tools must declare confirmation requirement.");
for (const forbidden of ["product.api.call", "execute_anything", "manage_everything", "raw_sql", "arbitrary_url_fetch", "shell.run_anything", "file.write_anywhere"]) {
  if (tools.includes(forbidden)) issues.push(`Forbidden tool pattern present in product tools: ${forbidden}`);
}

for (const file of packageYamlFiles) {
  const text = await readText(file);
  requireText(text, "schema: cap.v0.2", `${file} must use CAP v0.2.`);
  requireText(text, "product_integration:", `${file} must bind ProductIntegration.`);
  requireText(text, "tools:", `${file} must declare tool refs.`);
  requireText(text, "policy:", `${file} must reference policy.`);
  requireText(text, "evals:", `${file} must reference evals.`);
  for (const forbidden of ["allowedModes", "allowedAgents", "agentId + mode"]) {
    if (text.includes(forbidden)) issues.push(`${file} contains forbidden package routing term: ${forbidden}`);
  }
}

for (const file of packagePolicyFiles) {
  const text = await readText(file);
  requireText(text, "schema: cap.policy.v0.2", `${file} must use CAP policy v0.2.`);
  requireText(text, "default_tool_decision: deny", `${file} must fail closed by default.`);
  requireText(text, "data_boundary:", `${file} must declare data boundary.`);
}

requireText(harnessPort, "AgentHarnessPort", "Agent Harness port must exist.");
requireText(harnessPort, "packageRef", "Agent Harness port must route by packageRef.");
requireText(harnessAdapter, "toolProxyRequired: true", "Waggle Harness adapter must declare Tool Proxy requirement.");
requireText(harnessAdapter, "runPermissionBoundaryOwner: \"waggle_control_plane\"", "Waggle Harness adapter must keep RunPermissionBoundary owned by Waggle Control Plane.");
requireText(harnessAdapter, "context: run.context", "Remote Waggle createRun must receive enriched run context.");
requireText(agentRoutes, "/internal/agent-tools/v1/action_plans.create", "Agent ActionPlan proposal must pass through Product Tool Provider boundary.");
requireText(agentRoutes, "app.post(\"/context\"", "Agent context provider route must exist.");
requireText(toolGuard, "claimIdempotencyKey", "Product Tool Provider guard must claim idempotency keys.");
requireText(toolGuard, "requireAgentToolAuth", "Product Tool Provider guard must authenticate tool calls.");
requireText(waggleCallbacks, "eventType", "Waggle callback route must persist event type.");
requireText(waggleCallbacks, "payload", "Waggle callback route must persist event payload for unknown-safe events.");

const checks = [
  ["ProductIntegration protocol", productIntegration.includes("schema: waggle.product-integration.v0.6") ? "pass" : "fail"],
  ["AgentPackage CAP manifests", packageYamlFiles.length > 0 && issues.every((issue) => !issue.includes("package.yaml")) ? "pass" : "fail"],
  ["Tool Provider boundary", agentRoutes.includes("/internal/agent-tools/v1/action_plans.create") && toolGuard.includes("claimIdempotencyKey") ? "pass" : "fail"],
  ["RunPermissionBoundary ownership", harnessAdapter.includes("runPermissionBoundaryOwner") && productIntegration.includes("X-Waggle-Run-Permission-Boundary-Id") ? "pass" : "fail"],
  ["Callback event persistence", waggleCallbacks.includes("eventType") && waggleCallbacks.includes("payload") ? "pass" : "fail"],
];

const report = { status: issues.length === 0 ? "pass" : "fail", checks: Object.fromEntries(checks), issues };
const markdown = `# PlanBee Agent Contract Tests

Generated by \`npm run ci:agent-contracts\`.

${table(["Check", "Status"], checks)}

## Issues

${issues.length ? issues.map((issue) => `- ${issue}`).join("\n") : "No Agent contract issues."}
`;

await writeReport("agent-contract-tests", report, markdown);
failIfIssues("Agent contract tests", issues);
console.log(`Agent contract tests passed. Report: ${pathFromRoot("reports/ci/agent-contract-tests.md")}`);

function requireText(text, snippet, message) {
  if (!text.includes(snippet)) issues.push(message);
}
