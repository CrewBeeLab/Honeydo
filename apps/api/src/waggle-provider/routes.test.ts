import assert from "node:assert/strict";
import type { ProviderCapabilityResolvePayload, ProviderRequestEnvelope } from "@crewbeelab/waggle-sdk/contracts";
import { createInMemoryProductStore } from "../product-store/in-memory-product-store";
import { buildHoneydoRunProviderRequest, getHoneydoProviderRequirement } from "../agent-harness/honeydo-waggle-surface";

process.env.NODE_ENV = "test";
const { buildApp } = await import("../main");

const store = createInMemoryProductStore();
store.todos.set("todo_provider_other_workspace", { ...store.todos.get("todo_seed_1")!, id: "todo_provider_other_workspace", workspaceId: "other_workspace", title: "Honeydo provider other workspace secret", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
store.docs.set("doc_provider_default", { id: "doc_provider_default", workspaceId: "default", title: "Default workspace decision", content: "default", sourceType: "manual", linkedTodoIds: [], tags: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
store.docs.set("doc_provider_other_workspace", { id: "doc_provider_other_workspace", workspaceId: "other_workspace", title: "Other workspace decision secret", content: "secret", sourceType: "manual", linkedTodoIds: [], tags: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
store.agentRuns.set("agent_run_provider_test", {
  id: "agent_run_provider_test",
  workspaceId: "default",
  sessionId: "session_provider_test",
  agentId: "honeydo.todo-manager",
  mode: "agent-package",
  status: "running",
  actorUserId: "dev-user",
  input: { message: "provider test" },
  createdAt: new Date().toISOString(),
  startedAt: new Date().toISOString(),
});

const app = buildApp(store);
await app.ready();

assert.equal(buildHoneydoRunProviderRequest("honeydo.todo-manager").requestedConfirmationBridge, undefined, "RunProviderRequest should request optional capabilities only; required confirmation bridge comes from AgentPackageProviderRequirement");

const health = await app.inject({ method: "GET", url: "/waggle-provider/v1/health" });
assert.equal(health.statusCode, 200);
assert.equal(health.json<{ providerId: string; protocolVersion: string }>().providerId, "honeydo");
assert.equal(health.json<{ protocolVersion: string }>().protocolVersion, "waggle.provider.v0.2");

const capabilityResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/capabilities/resolve",
  payload: envelope("capabilities.resolve", capabilityResolvePayload({
    run: {
      runId: "agent_run_provider_test",
      agentPackageId: "honeydo.todo-manager",
      actorRef: "user:dev-user",
      requestedTools: ["honeydo.docs.draft_from_chat"],
      requestedContexts: ["honeydo.recent_docs_refs"],
      requestedCallbacks: ["evidence.ready"],
    },
  })),
});
assert.equal(capabilityResponse.statusCode, 200);
const capabilityBody = capabilityResponse.json<{ status: string; output: { enabledTools: string[]; enabledContexts: string[]; productVisibility: { exposeToolNameToUser: boolean } } }>();
assert.equal(capabilityBody.status, "ok");
assert.ok(capabilityBody.output.enabledTools.includes("honeydo.action_plans.create"), "required proposal tool should be enabled from AgentPackage requirements");
assert.ok(capabilityBody.output.enabledTools.includes("honeydo.docs.draft_from_chat"), "requested optional tool should be enabled");
assert.ok(capabilityBody.output.enabledContexts.includes("honeydo.recent_docs_refs"), "requested optional context should be enabled");
assert.equal(capabilityBody.output.productVisibility.exposeToolNameToUser, false, "Product Mode must hide raw tool names from ordinary users");

const undeclaredResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/capabilities/resolve",
  payload: envelope("capabilities.resolve", capabilityResolvePayload({
    run: {
      runId: "agent_run_provider_test",
      agentPackageId: "honeydo.todo-manager",
      actorRef: "user:dev-user",
      requestedTools: ["shell.exec"],
    },
  })),
});
assert.equal(undeclaredResponse.statusCode, 400, "undeclared RunProviderRequest capability should fail closed");

const mismatchedRequirementPayload = capabilityResolvePayload({
  run: {
    runId: "agent_run_provider_test",
    agentPackageId: "honeydo.todo-manager",
    actorRef: "user:dev-user",
  },
});
const mismatchedRequirementResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/capabilities/resolve",
  payload: envelope("capabilities.resolve.mismatched_requirements", {
    ...mismatchedRequirementPayload,
    packageRequirements: { ...mismatchedRequirementPayload.packageRequirements, requiredTools: ["honeydo.todos.search"] },
  }),
});
assert.equal(mismatchedRequirementResponse.statusCode, 400, "capabilities.resolve should fail closed when packageRequirements drift from Honeydo AgentPackage declaration");

const requiredBridgeRequestResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/capabilities/resolve",
  payload: envelope("capabilities.resolve.required_bridge", capabilityResolvePayload({
    run: {
      runId: "agent_run_provider_test",
      agentPackageId: "honeydo.todo-manager",
      actorRef: "user:dev-user",
      requestedConfirmationBridge: "honeydo.todo_delta_review_card",
    },
  })),
});
assert.equal(requiredBridgeRequestResponse.statusCode, 400, "RunProviderRequest must not request required capabilities; required bridges come from AgentPackageProviderRequirement");

const optionalBridgeRequestResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/capabilities/resolve",
  payload: envelope("capabilities.resolve.optional_bridge", capabilityResolvePayload({
    run: {
      runId: "agent_run_provider_chat_test",
      agentPackageId: "honeydo.chat-assistant",
      actorRef: "user:dev-user",
      requestedConfirmationBridge: "honeydo.todo_delta_review_card",
    },
  })),
});
assert.equal(optionalBridgeRequestResponse.statusCode, 200);
assert.ok(optionalBridgeRequestResponse.json<{ output: { enabledConfirmationBridges?: string[] } }>().output.enabledConfirmationBridges?.includes("honeydo.todo_delta_review_card"), "requested optional confirmation bridge should be included in resolved enabledConfirmationBridges");

const toolResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/tools/invoke",
  payload: envelope("tools.invoke", {
    toolCallId: "tool_call_provider_search",
    toolName: "honeydo.todo.search",
    input: { query: "Honeydo", workspaceId: "default" },
    schemaHash: "sha256:test",
    boundaryHash: "sha256:test",
    productMode: true,
    directMode: false,
  }),
});
assert.equal(toolResponse.statusCode, 200);
assert.equal(toolResponse.json<{ output: { toolCallId: string } }>().output.toolCallId, "tool_call_provider_search");
assert.equal(store.agentToolCalls.get("tool_call_provider_search")?.status, "completed", "Provider Protocol tool call should pass through internal Tool Provider auditing");

const contextResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/contexts/fetch",
  payload: envelope("contexts.fetch", {
    contextFetchId: "context_fetch_provider_settings",
    contextKey: "honeydo.workspace_settings",
    input: { workspaceId: "default" },
    freshness: "run_start",
  }),
});
assert.equal(contextResponse.statusCode, 200);
assert.equal(contextResponse.json<{ output: { contextKey: string; evidence: { policy: string } } }>().output.contextKey, "honeydo.workspace_settings");
assert.equal(contextResponse.json<{ output: { evidence: { policy: string } } }>().output.evidence.policy, "store_ref_hash");

const todoContextResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/contexts/fetch",
  payload: envelope("contexts.fetch.todos", {
    contextFetchId: "context_fetch_provider_todos",
    contextKey: "honeydo.current_todos_snapshot",
    input: { workspaceId: "default" },
    freshness: "run_start",
  }),
});
assert.equal(todoContextResponse.statusCode, 200);
assert.equal(todoContextResponse.json<{ output: { value: { items: Array<{ id: string }> } } }>().output.value.items.some((item) => item.id === "todo_provider_other_workspace"), false, "Provider context fetch must not leak Todos from another workspace");

const docsContextResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/contexts/fetch",
  payload: envelope("contexts.fetch.docs", {
    contextFetchId: "context_fetch_provider_docs",
    contextKey: "honeydo.recent_docs_refs",
    input: { workspaceId: "default" },
    freshness: "run_start",
  }),
});
assert.equal(docsContextResponse.statusCode, 200);
assert.equal(docsContextResponse.json<{ output: { value: { items: Array<{ id: string }> } } }>().output.value.items.some((item) => item.id === "doc_provider_other_workspace"), false, "Provider context fetch must not leak Docs from another workspace");

process.env.WAGGLE_CALLBACK_TOKEN = "provider-callback-token";
const callbackDeliverResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/callbacks/deliver",
  payload: envelope("callbacks.deliver", {
    eventId: "event_provider_callback_deliver",
    eventType: "message.completed",
    sequence: 1,
    runId: "agent_run_provider_test",
    payload: { content: "Provider delivered callback" },
    idempotencyKey: "idem_provider_callback_deliver",
  }),
});
delete process.env.WAGGLE_CALLBACK_TOKEN;
assert.equal(callbackDeliverResponse.statusCode, 200, "Provider callbacks.deliver should forward configured callback token to the internal callback route");
assert.ok(Array.from(store.agentRunEvents.values()).some((event) => event.eventType === "message.completed" && event.agentRunId === "agent_run_provider_test"));

const confirmationResponse = await app.inject({
  method: "POST",
  url: "/waggle-provider/v1/confirmations/describe",
  payload: envelope("confirmations.describe", {
    proposalId: "proposal_provider_test",
    proposalType: "honeydo.todo_delta",
    requestedBridge: "honeydo.todo_delta_review_card",
    proposal: {
      title: "新增待办建议",
      summary: "Agent 建议新增一个 Todo。",
      effects: [{ effectId: "effect_1", kind: "create", objectType: "todo", userVisibleSummary: "新增 Todo" }],
    },
  }),
});
assert.equal(confirmationResponse.statusCode, 200);
const confirmationBody = confirmationResponse.json<{ output: { cardKind: string; supportedDecisions: string[]; userVisibleEffects: Array<{ exposeToolNameToUser: boolean }> } }>();
assert.equal(confirmationBody.output.cardKind, "TodoDeltaReviewCard");
assert.ok(confirmationBody.output.supportedDecisions.includes("revise_via_chat"));
assert.equal(confirmationBody.output.userVisibleEffects[0]?.exposeToolNameToUser, false);

await app.close();
console.log("waggle provider protocol routes test passed");

function envelope<TPayload>(operation: string, payload: TPayload): ProviderRequestEnvelope<TPayload> {
  return {
    requestId: `request_${operation}_${Date.now()}`,
    providerId: "honeydo",
    providerInstallationId: "provider_installation_test",
    runRef: {
      projectId: "project_provider_test",
      sessionId: "session_provider_test",
      runId: "agent_run_provider_test",
      agentPackageId: "honeydo.todo-manager",
      actorRef: "user:dev-user",
      runProviderSurfaceId: "rps_provider_test",
      runPermissionBoundaryId: "rpb_provider_test",
    },
    idempotencyKey: `idem_${operation}_${Date.now()}`,
    sentAt: new Date().toISOString(),
    protocolVersion: "waggle.provider.v0.2",
    payload,
    signature: { mode: "none" },
  };
}

function capabilityResolvePayload(input: { run: ProviderCapabilityResolvePayload["run"] }): ProviderCapabilityResolvePayload {
  const packageId = input.run.agentPackageId === "honeydo.chat-assistant" ? "honeydo.chat-assistant" : input.run.agentPackageId === "honeydo.decision-council" ? "honeydo.decision-council" : input.run.agentPackageId === "honeydo.docs-assistant" ? "honeydo.docs-assistant" : "honeydo.todo-manager";
  return {
    project: {
      projectId: "project_provider_test",
      externalRef: "honeydo:default:test",
      external: { provider: "honeydo", tenantRef: "default", projectRef: "test" },
    },
    session: {
      sessionId: "session_provider_test",
      agentPackageId: packageId,
    },
    run: input.run,
    packageRequirements: getHoneydoProviderRequirement(packageId),
    boundaryDraft: {
      confirmationOwner: "product",
      directMode: false,
      productMode: true,
    },
  };
}
