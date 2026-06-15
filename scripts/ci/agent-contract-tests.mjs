import { exists, failIfIssues, pathFromRoot, readText, table, walkFiles, writeReport } from "./lib.mjs";

const issues = [];
const productIntegration = await readText("agent/product-integrations/honeydo/product-integration.yaml");
const providerBundle = await readText("agent/product-integrations/honeydo/provider.bundle.yaml");
const tools = await readText("agent/product-integrations/honeydo/tools.yaml");
const agentRoutes = [
  await readText("apps/api/src/modules/agent/routes.ts"),
  await readText("apps/api/src/modules/agent/agent-message-workflow.ts"),
].join("\n");
const waggleCallbacks = await readText("apps/api/src/modules/waggle-callbacks/routes.ts");
const waggleProviderRoutes = await readText("apps/api/src/waggle-provider/routes.ts");
const harnessPort = await readText("apps/api/src/agent-harness/port/agent-harness-port.ts");
const harnessAdapter = await readText("apps/api/src/agent-harness/waggle/waggle-harness-adapter.ts");
const agentRunRepository = await readText("apps/api/src/agent-harness/repository/agent-run-repository.ts");
const waggleRunGateway = await readText("apps/api/src/agent-harness/waggle/waggle-run-gateway.ts");
const waggleSetup = await readText("apps/api/src/agent-harness/waggle/honeydo-waggle-setup.ts");
const toolGuard = await readText("apps/api/src/internal-agent-tools/tool-request-guard.ts");

const packageYamlFiles = await walkFiles("agent/packages", (filePath) => toPortablePath(filePath).endsWith("/package.yaml"));
const packagePolicyFiles = await walkFiles("agent/packages", (filePath) => toPortablePath(filePath).endsWith("/policy.yaml"));

requireText(productIntegration, "schema: waggle.product-integration.v0.7", "ProductIntegration schema must match current Waggle contract.");
requireText(productIntegration, "toolProvider:", "ProductIntegration must define Tool Provider.");
requireText(productIntegration, "callback:", "ProductIntegration must define callback transport.");
requireText(productIntegration, "contextProvider:", "ProductIntegration must define context provider.");
requireText(productIntegration, "confirmationBridge:", "ProductIntegration must define product-owned confirmation bridge.");
requireText(productIntegration, "businessDatabaseOwner: product_backend", "ProductIntegration must keep business DB ownership in product backend.");
requireText(productIntegration, "X-Waggle-Run-Permission-Boundary-Id", "Tool Provider headers must include RunPermissionBoundary id.");
requireText(productIntegration, 'package: "@crewbeelab/waggle-sdk"', "ProductIntegration must declare the current Waggle SDK package name.");

requireText(providerBundle, "schemaVersion: waggle.provider-bundle.v0.2", "ProviderBundle must use current Waggle provider bundle schema.");
requireText(providerBundle, "protocol: http-provider-protocol", "ProviderBundle must declare HTTP Provider Protocol.");
requireText(providerBundle, "basePath: /waggle-provider/v1", "ProviderBundle must point at Honeydo Provider Server.");
requireText(providerBundle, "directBusinessWrites: deny", "ProviderBundle must deny direct business writes.");
requireText(providerBundle, "proposalCommitSplit: required", "ProviderBundle must require proposal/commit split.");

requireText(tools, "schema: cap.tools.v0.2", "Tool registry must use CAP tools schema.");
requireText(tools, "idempotencyRequired: true", "At least one write/proposal tool must declare idempotency.");
requireText(tools, "confirmationRequired: true", "Business effect tools must declare confirmation requirement.");
for (const forbidden of ["product.api.call", "execute_anything", "manage_everything", "raw_sql", "arbitrary_url_fetch", "shell.run_anything", "file.write_anywhere"]) {
  if (tools.includes(forbidden)) issues.push(`Forbidden tool pattern present in product tools: ${forbidden}`);
}

for (const file of packageYamlFiles) {
  const text = await readText(file);
  requireText(text, "schema: cap.v0.2", `${file} must use CAP v0.2.`);
  requireText(text, "product_integration:", `${file} must bind ProductIntegration.`);
  requireText(text, "tools:", `${file} must declare tool refs.`);
  requireText(text, "providerRequirements:", `${file} must declare Waggle v1.3 provider requirements.`);
  requireText(text, "model:", `${file} must declare Waggle v1.3 model policy without raw key.`);
  requireText(text, "persistRunKey: false", `${file} must forbid persisted Product Mode run keys.`);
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
requireText(agentRunRepository, "AgentRunRepository", "AgentRunRepository boundary must exist.");
requireText(agentRunRepository, "ProductStoreAgentRunRepository", "ProductStore-backed AgentRunRepository adapter must exist.");
requireText(waggleRunGateway, "WaggleRunGateway", "WaggleRunGateway boundary must exist.");
requireText(waggleRunGateway, "SdkWaggleRunGateway", "SDK-first WaggleRunGateway adapter must exist.");
requireText(waggleRunGateway, "@crewbeelab/waggle-sdk/client", "WaggleRunGateway must use @crewbeelab/waggle-sdk.");
requireText(waggleSetup, "bindAgentPackage", "Waggle setup must bind package-scoped AgentPackage provider capability to the project.");
requireText(waggleSetup, "defaultAgentId", "Waggle setup must bind package-scoped default agent intent when configured.");
requireText(waggleRunGateway, "modelRequest", "WaggleRunGateway must support run-scoped modelRequest.");
requireText(waggleRunGateway, "createForSession", "WaggleRunGateway must use SDK session-bound run creation.");
requireText(waggleRunGateway, "agentId", "WaggleRunGateway must pass package-scoped root agent intent.");
requireText(waggleRunGateway, "runs.execute", "WaggleRunGateway must let Waggle/PI drive the run loop through /runs/:id/execute.");
requireText(waggleRunGateway, "runs.events", "WaggleRunGateway must stream product-visible run events from Waggle.");
requireText(waggleRunGateway, "HttpWaggleRunGateway", "HTTP fallback WaggleRunGateway adapter must remain available.");
requireText(waggleProviderRoutes, "capabilities/resolve", "Honeydo Provider Server must implement capabilities.resolve.");
requireText(waggleProviderRoutes, "tools/invoke", "Honeydo Provider Server must implement tools.invoke.");
requireText(waggleProviderRoutes, "contexts/fetch", "Honeydo Provider Server must implement contexts.fetch.");
requireText(waggleProviderRoutes, "callbacks/deliver", "Honeydo Provider Server must implement callbacks.deliver.");
requireText(waggleProviderRoutes, "confirmations/describe", "Honeydo Provider Server must implement confirmations.describe.");
requireText(waggleProviderRoutes, "TOOL_NOT_IN_RUN_SURFACE", "Honeydo Provider Server must reject tools outside package surface.");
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
  ["ProductIntegration protocol", productIntegration.includes("schema: waggle.product-integration.v0.7") ? "pass" : "fail"],
  ["AgentPackage CAP manifests", packageYamlFiles.length > 0 && packagePolicyFiles.length > 0 && issues.every((issue) => !issue.includes("agent/packages/")) ? "pass" : "fail"],
  ["AgentRunRepository boundary", agentRunRepository.includes("AgentRunRepository") && agentRunRepository.includes("listEvents") ? "pass" : "fail"],
  ["WaggleRunGateway SDK boundary", waggleRunGateway.includes("SdkWaggleRunGateway") && waggleRunGateway.includes("@crewbeelab/waggle-sdk/client") && waggleRunGateway.includes("createRun") ? "pass" : "fail"],
  ["Waggle v1.3 Provider Protocol", providerBundle.includes("http-provider-protocol") && waggleProviderRoutes.includes("capabilities/resolve") ? "pass" : "fail"],
  ["Tool Provider boundary", agentRoutes.includes("/internal/agent-tools/v1/action_plans.create") && toolGuard.includes("claimIdempotencyKey") ? "pass" : "fail"],
  ["RunPermissionBoundary ownership", harnessAdapter.includes("runPermissionBoundaryOwner") && productIntegration.includes("X-Waggle-Run-Permission-Boundary-Id") ? "pass" : "fail"],
  ["Callback event persistence", waggleCallbacks.includes("eventType") && waggleCallbacks.includes("payload") ? "pass" : "fail"],
];
const checkFailures = checks.filter(([, status]) => status === "fail").map(([name]) => `Agent contract check failed: ${name}`);
const reportIssues = [...issues, ...checkFailures.filter((failure) => !issues.includes(failure))];

const report = { status: reportIssues.length === 0 ? "pass" : "fail", checks: Object.fromEntries(checks), issues: reportIssues };
const markdown = `# Honeydo Agent Contract Tests

Generated by \`npm run ci:agent-contracts\`.

${table(["Check", "Status"], checks)}

## Issues

${reportIssues.length ? reportIssues.map((issue) => `- ${issue}`).join("\n") : "No Agent contract issues."}
`;

await writeReport("agent-contract-tests", report, markdown);
failIfIssues("Agent contract tests", reportIssues);
console.log(`Agent contract tests passed. Report: ${pathFromRoot("reports/ci/agent-contract-tests.md")}`);

function requireText(text, snippet, message) {
  if (!text.includes(snippet)) issues.push(message);
}

function toPortablePath(filePath) {
  return filePath.replaceAll("\\", "/");
}
