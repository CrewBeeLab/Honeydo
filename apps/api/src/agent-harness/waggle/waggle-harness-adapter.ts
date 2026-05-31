import type { AgentRunEventRecord, AgentRunRecord, PlanBeeProductStore } from "../../product-store/product-store";
import { WaggleClient } from "../../integrations/waggle.client";
import { createTimestampedId } from "../../shared/ids";
import { nowIso } from "../../shared/time";
import type { AgentHarnessPort, CompleteAgentRunInput, CreateAgentRunInput, ExplainPermissionInput, FailAgentRunInput, PermissionExplanation, ProductAgentRunEvent, ProductAgentSessionRef } from "../port/agent-harness-port";

export interface WaggleHarnessAdapterOptions {
  provider?: "waggle" | "mock";
  waggleClient?: WaggleClient;
  startRemoteRun?: boolean;
}

const DEFAULT_PACKAGE_VERSION = "0.3.0";

export class WaggleHarnessAdapter implements AgentHarnessPort {
  private readonly waggleClient: WaggleClient;
  private readonly startRemoteRun: boolean;

  constructor(private readonly productStore: PlanBeeProductStore, options: WaggleHarnessAdapterOptions = {}) {
    this.waggleClient = options.waggleClient ?? new WaggleClient();
    this.startRemoteRun = options.startRemoteRun ?? process.env.PLANBEE_WAGGLE_CREATE_RUN === "true";
  }

  async getOrCreateSession(input: ProductAgentSessionRef): Promise<ProductAgentSessionRef> {
    return { ...input, waggleSessionId: input.waggleSessionId || input.productSessionId };
  }

  async createRun(input: CreateAgentRunInput): Promise<AgentRunRecord> {
    const now = nowIso();
    const runId = createTimestampedId("agent_run");
    const run: AgentRunRecord = {
      id: runId,
      workspaceId: input.workspaceId,
      sessionId: input.productSessionId,
      agentId: input.packageRef.id,
      mode: "agent-package",
      status: "running",
      actorUserId: input.actorUserId,
      input: {
        ...input.input,
        productId: input.productId,
        packageRef: input.packageRef,
        idempotencyKey: input.idempotencyKey,
      },
      context: {
        ...input.context,
        harnessProvider: "waggle",
        sdkFirst: true,
        productOwnedBusiness: true,
        toolProxyRequired: true,
        runPermissionBoundaryOwner: "waggle_control_plane",
      },
      startedAt: now,
      createdAt: now,
    };

    this.productStore.agentRuns.set(run.id, run);
    this.appendEvent(run, "run.created", { packageRef: input.packageRef, productSessionId: input.productSessionId });

    if (this.startRemoteRun) {
      try {
        const remote = await this.waggleClient.createRun({
          productIntegrationId: "planbee",
          agentPackageId: input.packageRef.id,
          sessionId: input.productSessionId,
          workspaceId: input.workspaceId,
          actorUserId: input.actorUserId,
          input: input.input,
          context: run.context,
          stream: true,
          packageRef: { source: "planbee-repo", path: `agent/packages/${input.packageRef.id}`, version: input.packageRef.version },
        });
        const updated = { ...run, waggleRunId: remote.runId, status: remote.status === "queued" ? "queued" as const : "running" as const };
        this.productStore.agentRuns.set(run.id, updated);
        this.appendEvent(updated, "run.worker_scheduled", { waggleRunId: remote.runId, status: remote.status });
        return updated;
      } catch (error) {
        const updated = { ...run, context: { ...run.context, remoteStartError: error instanceof Error ? error.message : String(error) } };
        this.productStore.agentRuns.set(run.id, updated);
        this.appendEvent(updated, "run.remote_start_failed", { message: updated.context?.remoteStartError });
        return updated;
      }
    }

    return run;
  }

  async completeRun(input: CompleteAgentRunInput): Promise<AgentRunRecord | undefined> {
    const run = this.productStore.agentRuns.get(input.agentRunId);
    if (!run) return undefined;
    const updated = { ...run, status: "completed" as const, completedAt: nowIso() };
    this.productStore.agentRuns.set(input.agentRunId, updated);
    this.appendEvent(updated, input.eventType ?? "run.succeeded", input.payload ?? { status: "completed" });
    return updated;
  }

  async failRun(input: FailAgentRunInput): Promise<AgentRunRecord | undefined> {
    const run = this.productStore.agentRuns.get(input.agentRunId);
    if (!run) return undefined;
    const updated = { ...run, status: "failed" as const, error: input.error, completedAt: nowIso() };
    this.productStore.agentRuns.set(input.agentRunId, updated);
    this.appendEvent(updated, input.eventType ?? "run.failed", input.payload ?? { error: input.error });
    return updated;
  }

  async *streamRunEvents(agentRunId: string): AsyncIterable<ProductAgentRunEvent> {
    const events = Array.from(this.productStore.agentRunEvents.values())
      .filter((event) => event.agentRunId === agentRunId)
      .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime());

    let sequence = 0;
    for (const event of events) {
      sequence += 1;
      yield {
        id: event.id,
        agentRunId: event.agentRunId,
        sequence,
        type: event.eventType,
        payload: event.payload,
        visibility: "product",
        createdAt: event.createdAt,
      };
    }
  }

  async explainPermission(input: ExplainPermissionInput): Promise<PermissionExplanation> {
    if (/^(database|shell|fs|network|permission|package|waggle)\./.test(input.toolName)) {
      return { decision: "deny", reasons: ["Forbidden by Honeydo product_api AgentPackage policy."], source: "local_contract" };
    }
    if (/delete|merge|commit|publish|write/.test(input.toolName)) {
      return { decision: "ask", reasons: ["Business write or destructive effect requires product-owned confirmation."], source: "local_contract" };
    }
    return { decision: "allow", reasons: ["Read/propose tool is allowed only when the Waggle Tool Proxy validates the run boundary."], source: "local_contract" };
  }

  private appendEvent(run: AgentRunRecord, eventType: string, payload: Record<string, unknown>): AgentRunEventRecord {
    const event: AgentRunEventRecord = {
      id: createTimestampedId("agent_run_event"),
      workspaceId: run.workspaceId,
      agentRunId: run.id,
      eventType,
      payload,
      createdAt: nowIso(),
    };
    this.productStore.agentRunEvents.set(event.id, event);
    return event;
  }
}

export function createPlanBeeWaggleHarness(productStore: PlanBeeProductStore, options: WaggleHarnessAdapterOptions = {}): WaggleHarnessAdapter {
  return new WaggleHarnessAdapter(productStore, options);
}

export const PLANBEE_DEFAULT_AGENT_PACKAGE_REF = {
  id: "planbee.todo-manager",
  version: DEFAULT_PACKAGE_VERSION,
} as const;
