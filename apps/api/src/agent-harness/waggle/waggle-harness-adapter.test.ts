import assert from "node:assert/strict";
import { createInMemoryProductStore } from "../../product-store/in-memory-product-store";
import { createHoneydoWaggleHarness, HONEYDO_DEFAULT_AGENT_PACKAGE_REF } from "./waggle-harness-adapter";
import type { CreateWaggleRunInput, CreateWaggleRunResult, WaggleRunGateway, WaggleRunGatewayStatus } from "./waggle-run-gateway";
import type { WaggleRunEvent } from "../../integrations/waggle.client";

const capturedRuns: CreateWaggleRunInput[] = [];

const fakeGateway: WaggleRunGateway = {
  async createRun(input: CreateWaggleRunInput): Promise<CreateWaggleRunResult> {
    capturedRuns.push(input);
    return { runId: "waggle_run_test", projectId: "prj_test", status: "started" };
  },
  async getRun(runId: string): Promise<WaggleRunGatewayStatus> {
    return { runId, status: "running" };
  },
  async cancelRun(runId: string): Promise<WaggleRunGatewayStatus> {
    return { runId, status: "cancelled" };
  },
  async *streamRunEvents(runId: string): AsyncIterable<WaggleRunEvent> {
    yield {
      id: "evt_message_delta",
      runId,
      sessionId: "session_waggle_agent_test",
      sequence: 7,
      type: "message.delta",
      payload: { delta: "hello" },
      visibility: "product",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
  },
};

const store = createInMemoryProductStore();
const harness = createHoneydoWaggleHarness(store, { waggleRunGateway: fakeGateway, startRemoteRun: true });

const run = await harness.createRun({
  productId: "honeydo",
  productSessionId: "session_waggle_agent_test",
  workspaceId: "default",
  actorUserId: "dev-user",
  packageRef: HONEYDO_DEFAULT_AGENT_PACKAGE_REF,
  agentId: "todo-lead",
  input: { type: "user_message", message: "stream this" },
  context: { route: "/agent" },
  idempotencyKey: "session_waggle_agent_test:user_message_1",
});

assert.equal(capturedRuns.length, 1);
assert.equal(capturedRuns[0]?.agentId, "todo-lead");
assert.equal(capturedRuns[0]?.stream, true);
assert.equal(run.waggleRunId, "waggle_run_test");
assert.equal(run.context?.rootAgentId, "todo-lead");

const streamedEvents = [];
for await (const event of harness.streamRunEvents(run.id)) streamedEvents.push(event);

assert.equal(streamedEvents.some((event) => event.type === "run.created"), true);
const remoteMessage = streamedEvents.find((event) => event.type === "message.delta");
assert.equal(remoteMessage?.payload.waggleRunId, "waggle_run_test");
assert.equal(remoteMessage?.payload.delta, "hello");

console.log("waggle harness adapter test passed");
