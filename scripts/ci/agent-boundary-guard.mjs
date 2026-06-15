import { exists, failIfIssues, pathFromRoot, readText, table, walkFiles, writeReport } from "./lib.mjs";

const productIntegration = await readText("agent/product-integrations/honeydo/product-integration.yaml");
const productTools = await readText("agent/product-integrations/honeydo/tools.yaml");
const policyContracts = await readText("packages/policy-contracts/src/index.ts");
const toolNames = await readText("apps/api/src/internal-agent-tools/tool-names.ts");
const devRoutes = await readText("apps/api/src/modules/dev/routes.ts");
const waggleClient = await readText("apps/api/src/integrations/waggle.client.ts");
const agentHarnessPort = await readText("apps/api/src/agent-harness/port/agent-harness-port.ts");
const waggleHarnessAdapter = await readText("apps/api/src/agent-harness/waggle/waggle-harness-adapter.ts");
const agentRunRepository = await readText("apps/api/src/agent-harness/repository/agent-run-repository.ts");
const waggleRunGateway = await readText("apps/api/src/agent-harness/waggle/waggle-run-gateway.ts");
const agentRoutes = [
  await readText("apps/api/src/modules/agent/routes.ts"),
  await readText("apps/api/src/modules/agent/agent-message-workflow.ts"),
  await readText("apps/api/src/modules/agent/todo-candidate-action-plan.ts"),
  await readText("apps/api/src/modules/agent/todo-write-action-plan.ts"),
].join("\n");
const actionPlanService = await readText("apps/api/src/domain/action-plan.service.ts");
const actionPlanExecutor = await readText("apps/api/src/domain/action-plan-executor.ts");

const requiredPackageIds = ["honeydo.todo-manager", "honeydo.decision-council", "honeydo.docs-assistant", "honeydo.chat-assistant"];
const forbiddenProviderTools = ["todos.create", "todos.update", "todos.delete", "action_plans.execute_confirmed", "settings.update", "prompt.update", "tool_manifest.update", "permission_policy.update", "fs.", "shell.", "database."];
const requiredDeniedPatterns = ["fs.*", "shell.*", "network.*", "database.*", "settings.update", "prompt.update", "tool_manifest.update", "permission_policy.update", "action_plans.execute_confirmed"];
const issues = [];
const packageFiles = await walkFiles("agent/packages", (filePath) => filePath.endsWith(".yaml") || filePath.endsWith(".md"));
const packageTexts = Object.fromEntries(await Promise.all(packageFiles.map(async (file) => [file, await readText(file)])));
const policyFiles = packageFiles.filter((file) => file.endsWith("/policy.yaml"));
const packageYamlFiles = packageFiles.filter((file) => file.endsWith("/package.yaml"));
const requiredPackageFiles = ["package.yaml", "agent.md", "policy.yaml", "evals.yaml"];

for (const id of requiredPackageIds) {
  const packagePath = `agent/packages/${id}/package.yaml`;
  if (!exists(packagePath)) issues.push(`Missing AgentPackage: ${packagePath}`);
  if (!productIntegration.includes(`ref: ${id}@0.3.0`)) issues.push(`ProductIntegration missing package ref: ${id}`);
  if (!toolNames.includes(`"${id}"`)) issues.push(`API package allowlist missing: ${id}`);
  for (const file of requiredPackageFiles) {
    if (!exists(`agent/packages/${id}/${file}`)) issues.push(`CAP required file missing: agent/packages/${id}/${file}`);
  }
  if (!exists(`agent/packages/${id}/schemas/input.schema.json`)) issues.push(`Input schema missing for ${id}`);
  if (!exists(`agent/packages/${id}/schemas/output.schema.json`)) issues.push(`Output schema missing for ${id}`);
}

if (!productIntegration.includes("schema: waggle.product-integration.v0.7")) issues.push("ProductIntegration must use schema: waggle.product-integration.v0.7.");
if (!productIntegration.includes("allowedToolNamespaces:") || !productIntegration.includes("honeydo.*")) issues.push("ProductIntegration must declare allowedToolNamespaces: honeydo.*.");
if (!productIntegration.includes("businessDatabaseOwner: product_backend")) issues.push("ProductIntegration must declare product backend data ownership.");
if (!productIntegration.includes('package: "@crewbeelab/waggle-sdk"') || !productIntegration.includes('supportedRange: "^0.8.4"')) issues.push("ProductIntegration must declare @crewbeelab/waggle-sdk ^0.8.4 compatibility.");
if (!productTools.includes("schema: cap.tools.v0.2")) issues.push("ProductIntegration tools.yaml must use schema: cap.tools.v0.2.");

for (const tool of forbiddenProviderTools) {
  const exactToolPattern = new RegExp(`(^|\\s|- )${tool.replaceAll(".", "\\.")}(\\s|$)`, "m");
  if (exactToolPattern.test(toolNames)) issues.push(`Forbidden provider tool exposed in API allowlist: ${tool}`);
}
for (const pattern of requiredDeniedPatterns) {
  if (!productTools.includes(pattern) || !policyContracts.includes(pattern)) issues.push(`Denied tool pattern missing from product tools/contracts: ${pattern}`);
  for (const policyFile of policyFiles) {
    if (!packageTexts[policyFile].includes(pattern)) issues.push(`Denied tool pattern missing from ${policyFile}: ${pattern}`);
  }
}
for (const packageYamlFile of packageYamlFiles) {
  const text = packageTexts[packageYamlFile];
  if (/^\s*mode(s)?\s*:/m.test(text) || text.includes("allowedModes")) issues.push(`AgentPackage must not use mode-based routing: ${packageYamlFile}`);
  if (!text.includes("schema: cap.v0.2")) issues.push(`AgentPackage must use CAP v0.2 schema: ${packageYamlFile}`);
  if (!text.includes("kind: agent-package")) issues.push(`AgentPackage missing kind: ${packageYamlFile}`);
  if (!text.includes("package_kind: agent")) issues.push(`AgentPackage must declare package_kind: agent: ${packageYamlFile}`);
  if (!text.includes("entrypoint:") || !text.includes("type: agent") || !text.includes("ref: agent.md")) issues.push(`AgentPackage missing structured entrypoint: ${packageYamlFile}`);
  if (!text.includes("product_integration:") || !text.includes("id: honeydo")) issues.push(`AgentPackage missing ProductIntegration binding: ${packageYamlFile}`);
  if (!text.includes("no_builtin_tools: true")) issues.push(`AgentPackage must disable built-in tools: ${packageYamlFile}`);
  if (!text.includes("tools:") || !text.includes("uses:")) issues.push(`AgentPackage missing tools.uses: ${packageYamlFile}`);
  if (!text.includes("policy:") || !text.includes("ref: policy.yaml")) issues.push(`AgentPackage missing policy.ref: ${packageYamlFile}`);
  if (!text.includes("evals:") || !text.includes("ref: evals.yaml")) issues.push(`AgentPackage missing evals.ref: ${packageYamlFile}`);
  if (!text.includes("contracts:") || !text.includes("schemas/input.schema.json") || !text.includes("schemas/output.schema.json")) issues.push(`AgentPackage missing input/output contracts: ${packageYamlFile}`);
}
for (const [file, text] of Object.entries(packageTexts)) {
  if (file.endsWith("/agent.md") && (!text.startsWith("---") || !text.includes("description:") || !text.includes("# Mission") || !text.includes("# Completion Gate") || !text.includes("# Failure Recovery"))) issues.push(`agent.md missing CAP frontmatter or required sections: ${file}`);
  if (file.endsWith("/policy.yaml") && (!text.includes("schema: cap.policy.v0.2") || !text.includes("default_tool_decision: deny") || !text.includes("tool_permissions:") || !text.includes("data_boundary:") || !text.includes("guardrails:"))) issues.push(`policy.yaml missing CAP policy structure: ${file}`);
  if (file.endsWith("/context.yaml") && (!text.includes("schema: cap.context.v0.2") || !text.includes("model_context:") || !text.includes("runtime_context:") || !text.includes("hidden_from_model:"))) issues.push(`context.yaml missing model/runtime context split: ${file}`);
  if (file.endsWith("/evals.yaml") && (!text.includes("schema: cap.evals.v0.2") || !text.includes("release_gate:") || !text.includes("cases:"))) issues.push(`evals.yaml missing CAP evals structure: ${file}`);
  if (file.endsWith("/tools.yaml") && !text.includes("schema: cap.tools.v0.2")) issues.push(`tools.yaml missing CAP tools schema: ${file}`);
}
if (devRoutes.includes("/agent-package/honeydo-agent") || devRoutes.includes("modes:")) issues.push("Developer API must expose ProductIntegration/AgentPackages, not mode-routed honeydo-agent endpoints.");
if (waggleClient.includes('agentId: "honeydo-agent"') || /^\s*mode\s*:/m.test(waggleClient)) issues.push("Waggle client request must not use legacy agentId+mode routing.");
if (!agentHarnessPort.includes("AgentHarnessPort") || !agentHarnessPort.includes("packageRef")) issues.push("Agent Harness port must expose a packageRef-based interface.");
if (!waggleHarnessAdapter.includes("createHoneydoWaggleHarness") || !waggleHarnessAdapter.includes("runPermissionBoundaryOwner")) issues.push("Waggle Harness adapter must preserve SDK-first RunPermissionBoundary boundary metadata.");
if (!agentRunRepository.includes("AgentRunRepository") || !agentRunRepository.includes("ProductStoreAgentRunRepository")) issues.push("AgentRunRepository must isolate local AgentRun projection persistence.");
if (!waggleRunGateway.includes("WaggleRunGateway") || !waggleRunGateway.includes("SdkWaggleRunGateway") || !waggleRunGateway.includes("@crewbeelab/waggle-sdk/client")) issues.push("WaggleRunGateway must be SDK-first using @crewbeelab/waggle-sdk.");
if (!waggleRunGateway.includes("createForSession") || !waggleRunGateway.includes("agentId") || !waggleRunGateway.includes("runs.execute") || !waggleRunGateway.includes("runs.events")) issues.push("WaggleRunGateway must use SDK session runs, package-scoped agentId, PI execute, and product event streaming.");
if (!waggleRunGateway.includes("HttpWaggleRunGateway")) issues.push("WaggleRunGateway must keep HTTP fallback for legacy/local Waggle API calls.");
if (!agentRoutes.includes('app.post("/context"')) issues.push("Agent context provider route missing: /api/v1/agent/context.");
if (!agentRoutes.includes("createActionPlanViaInternalTool") || !agentRoutes.includes("/internal/agent-tools/v1/action_plans.create")) issues.push("Agent ActionPlan proposals must route through the internal Product Tool Provider boundary.");
const councilTools = packageTexts["agent/packages/honeydo.decision-council/tools.yaml"] ?? "";
const councilPolicy = packageTexts["agent/packages/honeydo.decision-council/policy.yaml"] ?? "";
if (councilTools.includes("honeydo.todos.") || councilTools.includes("honeydo.action_plans.")) issues.push("Decision Council package exposes Todo or ActionPlan tools.");
if (!councilPolicy.includes("may_modify_todo: false") || !councilPolicy.includes("may_create_todo_action_plan: false")) issues.push("Council no-write policy is incomplete.");
const todoPolicy = packageTexts["agent/packages/honeydo.todo-manager/policy.yaml"] ?? "";
if (!todoPolicy.includes("required: true")) issues.push("Todo Manager policy must require user confirmation for write actions.");
if (!todoPolicy.includes("secondConfirmation: true")) issues.push("Todo Manager policy must require second confirmation for high-risk actions.");
if (!todoPolicy.includes("Never write to Honeydo database before user confirmation")) issues.push("Todo Manager policy missing no-write-before-confirmation red line.");
if (!todoPolicy.includes("Never call action_plans.execute_confirmed")) issues.push("Todo Manager policy must deny direct confirmed execution calls.");
if (!agentRoutes.includes("candidate_todo") || !agentRoutes.includes("duplicate_check")) issues.push("Agent message route must emit candidate and duplicate cards.");
if (!agentRoutes.includes("createActionPlan")) issues.push("Agent write flow must create ActionPlan instead of direct Todo write.");
if (!actionPlanService.includes('status: "pending_confirmation"')) issues.push("ActionPlan must start pending_confirmation.");
if (!actionPlanService.includes("executeConfirmedAction")) issues.push("ActionPlan confirmation must route through deterministic executor.");
if (!actionPlanExecutor.includes('action.type === "create_todo"')) issues.push("ActionPlan executor must explicitly handle create_todo.");

const checks = [
  ["Waggle ProductIntegration", productIntegration.includes("schema: waggle.product-integration.v0.7") && productIntegration.includes("productId: honeydo") ? "pass" : "fail"],
  ["Agent Harness adapter", agentHarnessPort.includes("AgentHarnessPort") && waggleHarnessAdapter.includes("createHoneydoWaggleHarness") ? "pass" : "fail"],
  ["AgentRunRepository boundary", agentRunRepository.includes("AgentRunRepository") && agentRunRepository.includes("appendEvent") ? "pass" : "fail"],
  ["WaggleRunGateway SDK boundary", waggleRunGateway.includes("SdkWaggleRunGateway") && waggleRunGateway.includes("@crewbeelab/waggle-sdk/client") && waggleRunGateway.includes("createRun") ? "pass" : "fail"],
  ["AgentPackages present", requiredPackageIds.every((id) => exists(`agent/packages/${id}/package.yaml`)) ? "pass" : "fail"],
  ["CAP package authoring format", packageYamlFiles.every((file) => packageTexts[file].includes("schema: cap.v0.2") && packageTexts[file].includes("package_kind: agent") && packageTexts[file].includes("tools:") && packageTexts[file].includes("uses:")) ? "pass" : "fail"],
  ["Model/runtime context split", requiredPackageIds.every((id) => (packageTexts[`agent/packages/${id}/context.yaml`] ?? "").includes("model_context:") && (packageTexts[`agent/packages/${id}/context.yaml`] ?? "").includes("runtime_context:")) ? "pass" : "fail"],
  ["No direct write tools", forbiddenProviderTools.every((tool) => !toolNames.includes(`\"${tool}\"`)) ? "pass" : "fail"],
  ["Dedupe card emitted", agentRoutes.includes("duplicate_check") ? "pass" : "fail"],
  ["ActionPlan required", agentRoutes.includes("createActionPlan") && actionPlanService.includes('status: "pending_confirmation"') ? "pass" : "fail"],
  ["Council no-write", councilPolicy.includes("may_modify_todo: false") ? "pass" : "fail"],
  ["Denied patterns", requiredDeniedPatterns.every((pattern) => productTools.includes(pattern) && policyContracts.includes(pattern)) ? "pass" : "fail"],
];

const report = { status: issues.length === 0 ? "pass" : "fail", checks: Object.fromEntries(checks), issues };
const markdown = `# Honeydo Agent Boundary Guard

Generated by \`npm run ci:contracts\`.

${table(["Check", "Status"], checks)}

## Issues

${issues.length ? issues.map((issue) => `- ${issue}`).join("\n") : "No hard Agent boundary issues."}
`;

await writeReport("agent-boundary-guard", report, markdown);
failIfIssues("Agent boundary guard", issues);
console.log(`Agent boundary guard passed. Report: ${pathFromRoot("reports/ci/agent-boundary-guard.md")}`);
