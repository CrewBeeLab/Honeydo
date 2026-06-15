import assert from "node:assert/strict";
import type { WaggleClient as CrewBeeWaggleClient } from "@crewbeelab/waggle-sdk/client";
import type { CreateProjectSessionRequest, CreateSessionRunRequest, JsonObject, RunEvent } from "@crewbeelab/waggle-sdk/contracts";
import { WaggleAPIError, WaggleNotFoundError } from "@crewbeelab/waggle-sdk/errors";
import { SdkWaggleRunGateway, type CreateWaggleRunInput } from "./waggle-run-gateway";

const previousAutoSetup = process.env.HONEYDO_WAGGLE_AUTO_SETUP;
const previousProviderBaseUrl = process.env.HONEYDO_WAGGLE_PROVIDER_BASE_URL;
const previousToolBaseUrl = process.env.HONEYDO_AGENT_TOOL_API_BASE_URL;
const previousObserveSurfaces = process.env.HONEYDO_WAGGLE_OBSERVE_SURFACES;

process.env.HONEYDO_WAGGLE_AUTO_SETUP = "true";
delete process.env.HONEYDO_WAGGLE_PROVIDER_BASE_URL;
delete process.env.HONEYDO_AGENT_TOOL_API_BASE_URL;
delete process.env.HONEYDO_WAGGLE_OBSERVE_SURFACES;

try {
  await testSessionBoundRunWhenAutoSetupDisabled();
  await testSessionRunExecuteAndEvents();
  await testMissingSessionIsCreated();
  await testArchivedSessionRejected();
  await testUnexpectedSessionLookupErrorPropagates();
} finally {
  restoreEnv("HONEYDO_WAGGLE_AUTO_SETUP", previousAutoSetup);
  restoreEnv("HONEYDO_WAGGLE_PROVIDER_BASE_URL", previousProviderBaseUrl);
  restoreEnv("HONEYDO_AGENT_TOOL_API_BASE_URL", previousToolBaseUrl);
  restoreEnv("HONEYDO_WAGGLE_OBSERVE_SURFACES", previousObserveSurfaces);
}

console.log("waggle run gateway test passed");

async function testSessionBoundRunWhenAutoSetupDisabled(): Promise<void> {
  process.env.HONEYDO_WAGGLE_AUTO_SETUP = "false";
  const calls = createCallRecorder();
  const client = createFakeSdkClient(calls, { sessionStatus: "active" });
  const gateway = new SdkWaggleRunGateway({ client });

  await gateway.createRun(createInput());

  assert.equal(calls.createForSessionRequests.length, 1);
  assert.deepEqual(calls.executedRunIds, ["waggle_run_gateway_test"]);
  process.env.HONEYDO_WAGGLE_AUTO_SETUP = "true";
}

async function testSessionRunExecuteAndEvents(): Promise<void> {
  const calls = createCallRecorder();
  const client = createFakeSdkClient(calls, { sessionStatus: "active" });
  const gateway = new SdkWaggleRunGateway({ client });

  const run = await gateway.createRun(createInput());

  assert.equal(run.runId, "waggle_run_gateway_test");
  assert.equal(run.projectId, "prj_gateway_test");
  assert.equal(calls.createForSessionRequests.length, 1);
  assert.equal(calls.createForSessionRequests[0]?.sessionId, "session_gateway_test");
  assert.equal(calls.createForSessionRequests[0]?.agentPackageId, "honeydo.todo-manager");
  assert.equal(calls.createForSessionRequests[0]?.agentId, "todo-lead");
  assert.deepEqual(calls.createForSessionRequests[0]?.runOptions, { stream: true, idempotencyKey: "idem-gateway-test" });
  assert.deepEqual(calls.executedRunIds, ["waggle_run_gateway_test"]);

  const events = [];
  for await (const event of gateway.streamRunEvents("waggle_run_gateway_test")) events.push(event);

  assert.equal(events.length, 3);
  assert.equal(events[0]?.type, "message.delta");
  assert.equal(events[1]?.type, "message.completed");
  assert.equal(events[2]?.type, "tool.call.completed");
  assert.equal(events.every((event) => event.visibility === "product"), true);
}

async function testMissingSessionIsCreated(): Promise<void> {
  const calls = createCallRecorder();
  const client = createFakeSdkClient(calls, { getSessionError: new WaggleNotFoundError("session not found", { status: 404 }) });
  const gateway = new SdkWaggleRunGateway({ client });

  await gateway.createRun(createInput());

  assert.equal(calls.createSessionRequests.length, 1);
  assert.equal(calls.createSessionRequests[0]?.id, "session_gateway_test");
  assert.equal(calls.createSessionRequests[0]?.agentPackageId, "honeydo.todo-manager");
  assert.equal(calls.createSessionRequests[0]?.metadata?.agentId, "todo-lead");
}

async function testArchivedSessionRejected(): Promise<void> {
  const calls = createCallRecorder();
  const client = createFakeSdkClient(calls, { sessionStatus: "archived" });
  const gateway = new SdkWaggleRunGateway({ client });

  await assert.rejects(() => gateway.createRun(createInput()), /session_archived/);
  assert.equal(calls.createForSessionRequests.length, 0);
  assert.equal(calls.executedRunIds.length, 0);
}

async function testUnexpectedSessionLookupErrorPropagates(): Promise<void> {
  const calls = createCallRecorder();
  const client = createFakeSdkClient(calls, { getSessionError: new WaggleAPIError("waggle unavailable", { status: 503 }) });
  const gateway = new SdkWaggleRunGateway({ client });

  await assert.rejects(() => gateway.createRun(createInput()), /waggle unavailable/);
  assert.equal(calls.createSessionRequests.length, 0);
  assert.equal(calls.createForSessionRequests.length, 0);
}

function createInput(): CreateWaggleRunInput {
  return {
    productIntegrationId: "honeydo",
    agentPackageId: "honeydo.todo-manager",
    agentId: "todo-lead",
    sessionId: "session_gateway_test",
    workspaceId: "default",
    actorUserId: "dev-user",
    input: { type: "user_message", message: "hello" },
    context: { source: "test" },
    stream: true,
    idempotencyKey: "idem-gateway-test",
    packageRef: { source: "honeydo-repo", path: "agent/packages/honeydo.todo-manager", version: "0.3.0" },
  };
}

function createCallRecorder(): {
  createSessionRequests: CreateProjectSessionRequest[];
  createForSessionRequests: CreateSessionRunRequest[];
  executedRunIds: string[];
} {
  return { createSessionRequests: [], createForSessionRequests: [], executedRunIds: [] };
}

function createFakeSdkClient(
  calls: ReturnType<typeof createCallRecorder>,
  options: { sessionStatus?: "active" | "idle" | "archived"; getSessionError?: Error },
): CrewBeeWaggleClient {
  const client = {
    projects: {
      async upsert() {
        return { project: { projectId: "prj_gateway_test", displayName: "Gateway Test", status: "active", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }, status: "created" };
      },
      async bindAgentPackage() {
        return { projectId: "prj_gateway_test", packageId: "honeydo.todo-manager", enabled: true };
      },
      async getSession() {
        if (options.getSessionError) throw options.getSessionError;
        return { sessionId: "session_gateway_test", status: options.sessionStatus ?? "active" };
      },
      async createSession(_projectId: string, request: CreateProjectSessionRequest) {
        calls.createSessionRequests.push(request);
        return { sessionId: request.id };
      },
    },
    providers: {
      bundles: {
        async create() {
          return { providerId: "honeydo", version: "0.3.0", status: "active" };
        },
      },
    },
    runs: {
      async createForSession(request: CreateSessionRunRequest) {
        calls.createForSessionRequests.push(request);
        return { id: "waggle_run_gateway_test", sessionId: request.sessionId, status: "queued" };
      },
      async execute(runId: string) {
        calls.executedRunIds.push(runId);
        return { ok: true };
      },
      async *events(): AsyncIterable<RunEvent> {
        yield createRunEvent("evt_delta", 1, "message.delta", { delta: "hel" }, "product");
        yield createRunEvent("evt_completed", 2, "message.completed", { content: "hello" }, "product");
        yield createRunEvent("evt_internal", 3, "run.context_packed", {}, "internal");
        yield createRunEvent("evt_tool", 4, "tool.call.completed", { toolName: "honeydo.todos.search" }, "product");
      },
    },
  };
  return client as unknown as CrewBeeWaggleClient;
}

function createRunEvent(id: string, sequence: number, type: string, payload: JsonObject, visibility: RunEvent["visibility"]): RunEvent {
  return {
    id,
    runId: "waggle_run_gateway_test",
    sessionId: "session_gateway_test",
    sequence,
    type,
    timestamp: "2026-01-01T00:00:00.000Z",
    payload,
    visibility,
  };
}

function restoreEnv(key: string, value: string | undefined): void {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}
