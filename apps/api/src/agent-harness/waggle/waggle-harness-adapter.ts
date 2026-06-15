import type { AgentRunRecord, HoneydoProductStore } from "../../product-store/product-store";
import { WaggleClient } from "../../integrations/waggle.client";
import { createTimestampedId } from "../../shared/ids";
import { nowIso } from "../../shared/time";
import { ProductStoreAgentRunRepository, type AgentRunRepository } from "../repository/agent-run-repository";
import type { AgentHarnessPort, CancelAgentRunInput, CompleteAgentRunInput, CreateAgentRunInput, ExplainPermissionInput, FailAgentRunInput, PermissionExplanation, ProductAgentRunEvent, ProductAgentSessionRef } from "../port/agent-harness-port";
import { createDefaultWaggleRunGateway, HttpWaggleRunGateway, type WaggleRunGateway } from "./waggle-run-gateway";

export interface WaggleHarnessAdapterOptions {
  provider?: "waggle" | "mock";
  agentRunRepository?: AgentRunRepository;
  waggleRunGateway?: WaggleRunGateway;
  waggleClient?: WaggleClient;
  startRemoteRun?: boolean;
}

const DEFAULT_PACKAGE_VERSION = "0.3.0";

export class WaggleHarnessAdapter implements AgentHarnessPort {
  private readonly agentRunRepository: AgentRunRepository;
  private readonly waggleRunGateway: WaggleRunGateway;
  private readonly startRemoteRun: boolean;

  constructor(agentRunRepository: AgentRunRepository, options: WaggleHarnessAdapterOptions = {}) {
    this.agentRunRepository = options.agentRunRepository ?? agentRunRepository;
    this.waggleRunGateway = options.waggleRunGateway ?? (options.waggleClient ? new HttpWaggleRunGateway(options.waggleClient) : createDefaultWaggleRunGateway());
    this.startRemoteRun = options.startRemoteRun ?? process.env.HONEYDO_WAGGLE_CREATE_RUN === "true";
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
        rootAgentId: input.agentId,
        harnessProvider: "waggle",
        sdkFirst: true,
        productOwnedBusiness: true,
        toolProxyRequired: true,
        runPermissionBoundaryOwner: "waggle_control_plane",
      },
      startedAt: now,
      createdAt: now,
    };

    this.agentRunRepository.createRun(run);
    this.agentRunRepository.appendEvent({ run, eventType: "run.created", payload: { packageRef: input.packageRef, productSessionId: input.productSessionId } });

    if (this.startRemoteRun) {
      try {
        const remote = await this.waggleRunGateway.createRun({
          productIntegrationId: "honeydo",
          agentPackageId: input.packageRef.id,
          agentId: input.agentId,
          sessionId: input.productSessionId,
          workspaceId: input.workspaceId,
          actorUserId: input.actorUserId,
          input: input.input,
          context: run.context,
          stream: true,
          callbackUrl: buildWaggleCallbackUrl(),
          packageRef: { source: "honeydo-repo", path: `agent/packages/${input.packageRef.id}`, version: input.packageRef.version },
        });
        const updated = { ...run, waggleRunId: remote.runId, status: remote.status === "queued" ? "queued" as const : "running" as const, context: { ...run.context, waggleProjectId: remote.projectId } };
        this.agentRunRepository.updateRun(updated);
        this.agentRunRepository.appendEvent({ run: updated, eventType: "run.worker_scheduled", payload: { waggleRunId: remote.runId, status: remote.status } });
        return updated;
      } catch (error) {
        const updated = { ...run, context: { ...run.context, remoteStartError: error instanceof Error ? error.message : String(error) } };
        this.agentRunRepository.updateRun(updated);
        this.agentRunRepository.appendEvent({ run: updated, eventType: "run.remote_start_failed", payload: { message: updated.context?.remoteStartError } });
        return updated;
      }
    }

    return run;
  }

  async completeRun(input: CompleteAgentRunInput): Promise<AgentRunRecord | undefined> {
    const run = this.agentRunRepository.getRun(input.agentRunId);
    if (!run) return undefined;
    const updated = { ...run, status: "completed" as const, completedAt: nowIso() };
    this.agentRunRepository.updateRun(updated);
    this.agentRunRepository.appendEvent({ run: updated, eventType: input.eventType ?? "run.succeeded", payload: input.payload ?? { status: "completed" } });
    return updated;
  }

  async failRun(input: FailAgentRunInput): Promise<AgentRunRecord | undefined> {
    const run = this.agentRunRepository.getRun(input.agentRunId);
    if (!run) return undefined;
    const updated = { ...run, status: "failed" as const, error: input.error, completedAt: nowIso() };
    this.agentRunRepository.updateRun(updated);
    this.agentRunRepository.appendEvent({ run: updated, eventType: input.eventType ?? "run.failed", payload: input.payload ?? { error: input.error } });
    return updated;
  }

  async cancelRun(input: CancelAgentRunInput): Promise<AgentRunRecord | undefined> {
    const run = this.agentRunRepository.getRun(input.agentRunId);
    if (!run) return undefined;
    if (run.waggleRunId && this.startRemoteRun) {
      try {
        await this.waggleRunGateway.cancelRun(run.waggleRunId);
      } catch (error) {
        this.agentRunRepository.appendEvent({ run, eventType: "run.remote_cancel_failed", payload: { message: error instanceof Error ? error.message : String(error) } });
      }
    }
    const updated = { ...run, status: "cancelled" as const, completedAt: nowIso() };
    this.agentRunRepository.updateRun(updated);
    this.agentRunRepository.appendEvent({ run: updated, eventType: "run.cancelled", payload: { reason: input.reason ?? "cancelled_by_product" } });
    return updated;
  }

  async *streamRunEvents(agentRunId: string): AsyncIterable<ProductAgentRunEvent> {
    const run = this.agentRunRepository.getRun(agentRunId);
    const events = this.agentRunRepository.listEvents(agentRunId);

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

    if (!run?.waggleRunId) return;
    for await (const event of this.waggleRunGateway.streamRunEvents(run.waggleRunId)) {
      sequence = Math.max(sequence + 1, event.sequence);
      yield {
        id: event.id,
        agentRunId,
        sequence,
        type: event.type,
        payload: { ...event.payload, waggleRunId: event.runId, waggleSequence: event.sequence },
        visibility: event.visibility,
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

}

export function createHoneydoWaggleHarness(productStore: HoneydoProductStore, options: WaggleHarnessAdapterOptions = {}): WaggleHarnessAdapter {
  return new WaggleHarnessAdapter(options.agentRunRepository ?? new ProductStoreAgentRunRepository(productStore), options);
}

export const HONEYDO_DEFAULT_AGENT_PACKAGE_REF = {
  id: "honeydo.todo-manager",
  version: DEFAULT_PACKAGE_VERSION,
} as const;

function buildWaggleCallbackUrl(): string | undefined {
  const baseUrl = process.env.HONEYDO_WAGGLE_CALLBACK_BASE_URL?.replace(/\/$/, "");
  if (!baseUrl) return undefined;
  return `${baseUrl}/internal/waggle-callbacks/v1/runs/{runId}/events`;
}
