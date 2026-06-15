import { createWaggleClient, type WaggleClient as CrewBeeWaggleClient } from "@crewbeelab/waggle-sdk/client";
import type { CreateProjectSessionRequest, CreateSessionRunRequest, JsonObject, JsonValue, RunEvent } from "@crewbeelab/waggle-sdk/contracts";
import { WaggleNotFoundError } from "@crewbeelab/waggle-sdk/errors";
import type { ParsedRunEvent } from "@crewbeelab/waggle-sdk/events";
import { WaggleClient, type WaggleRunEvent, type WaggleRunRequest, type WaggleRunStartResult, type WaggleRunStatus } from "../../integrations/waggle.client";
import { buildHoneydoRunModelRequestFromEnv } from "../honeydo-waggle-surface";
import { ensureHoneydoWaggleSetup } from "./honeydo-waggle-setup";

export type CreateWaggleRunInput = WaggleRunRequest;
export type CreateWaggleRunResult = WaggleRunStartResult;
export type WaggleRunGatewayStatus = WaggleRunStatus;

export interface WaggleRunGateway {
  createRun(input: CreateWaggleRunInput): Promise<CreateWaggleRunResult>;
  getRun(runId: string): Promise<WaggleRunGatewayStatus>;
  cancelRun(runId: string): Promise<WaggleRunGatewayStatus>;
  streamRunEvents(runId: string): AsyncIterable<WaggleRunEvent>;
}

export interface SdkWaggleRunGatewayOptions {
  client?: CrewBeeWaggleClient;
  baseUrl?: string;
  serviceToken?: string;
  projectTemplateId?: string;
  projectDisplayName?: string;
  projectRef?: string;
}

const DEFAULT_WAGGLE_BASE_URL = "http://127.0.0.1:8787";
const DEFAULT_PROJECT_TEMPLATE_ID = "product-provider-default";
const DEFAULT_PROJECT_DISPLAY_NAME = "Honeydo Agent Project";

export class SdkWaggleRunGateway implements WaggleRunGateway {
  private readonly client: CrewBeeWaggleClient;
  private readonly projectTemplateId: string;
  private readonly projectDisplayName: string;
  private readonly projectRef: string;

  constructor(options: SdkWaggleRunGatewayOptions = {}) {
    const serviceToken = options.serviceToken ?? process.env.WAGGLE_TOKEN ?? process.env.WAGGLE_SERVICE_TOKEN;
    this.client = options.client ?? createWaggleClient({
      baseUrl: options.baseUrl ?? process.env.WAGGLE_URL ?? process.env.WAGGLE_BASE_URL ?? DEFAULT_WAGGLE_BASE_URL,
      auth: serviceToken ? { type: "bearer", token: serviceToken } : { type: "none" },
      userAgent: "honeydo-api/waggle-sdk",
    });
    this.projectTemplateId = options.projectTemplateId ?? process.env.WAGGLE_PROJECT_TEMPLATE_ID ?? DEFAULT_PROJECT_TEMPLATE_ID;
    this.projectDisplayName = options.projectDisplayName ?? process.env.WAGGLE_PROJECT_DISPLAY_NAME ?? DEFAULT_PROJECT_DISPLAY_NAME;
    this.projectRef = options.projectRef ?? process.env.WAGGLE_PROJECT_REF ?? "default";
  }

  async createRun(input: CreateWaggleRunInput): Promise<CreateWaggleRunResult> {
    const setup = await ensureHoneydoWaggleSetup(this.client, input, { projectTemplateId: this.projectTemplateId, projectDisplayName: this.projectDisplayName, projectRef: this.projectRef });
    const agentId = resolveHoneydoAgentId(input);
    if (!setup.project) throw new Error("waggle_project_unavailable: Honeydo requires a Waggle project before creating a session-bound run.");
    const run = await this.createSessionRun(setup.project.projectId, input, agentId);
    await this.client.runs.execute(run.runId, { source: "honeydo_api" });
    await this.observeResolvedSurfaces(run.runId);
    return { runId: run.runId, projectId: run.projectId, status: normalizeStartStatus(run.status) };
  }

  async getRun(runId: string): Promise<WaggleRunGatewayStatus> {
    const run = await this.client.runs.get(runId);
    return { runId: readString(run, "runId") ?? readString(run, "id") ?? runId, status: normalizeRunStatus(readString(run, "status")) };
  }

  async cancelRun(runId: string): Promise<WaggleRunGatewayStatus> {
    const run = await this.client.runs.cancel(runId, { reason: "cancelled_by_honeydo" });
    return { runId: readString(run, "runId") ?? readString(run, "id") ?? runId, status: normalizeRunStatus(readString(run, "status") ?? "cancelled") };
  }

  async *streamRunEvents(runId: string): AsyncIterable<WaggleRunEvent> {
    for await (const event of this.client.runs.events(runId, { includeUnknown: true })) {
      const normalized = normalizeSdkRunEvent(event, runId);
      if (normalized && normalized.visibility === "product") yield normalized;
    }
  }

  private async createSessionRun(projectId: string, input: CreateWaggleRunInput, agentId: string | undefined): Promise<{ runId: string; projectId: string; status: string }> {
    const sessionId = await this.ensureProjectSession(projectId, input, agentId);
    const request: CreateSessionRunRequest = {
      sessionId,
      agentPackageId: input.agentPackageId,
      agentId,
      input: toJsonObject({
        ...input.input,
        productIntegrationId: input.productIntegrationId,
        productSessionId: input.sessionId,
        packageRef: input.packageRef,
      }),
      contextPatch: input.context ? toJsonObject(input.context) : undefined,
      modelRequest: input.modelRequest ?? buildHoneydoRunModelRequestFromEnv(),
      runOptions: { stream: input.stream ?? true, idempotencyKey: input.idempotencyKey },
      metadata: toJsonObject({ productIntegrationId: input.productIntegrationId, productSessionId: input.sessionId, callbackUrl: input.callbackUrl, packageRef: input.packageRef }),
    };
    const run = await this.client.runs.createForSession(request);
    return { runId: run.id, projectId, status: run.status };
  }

  private async ensureProjectSession(projectId: string, input: CreateWaggleRunInput, agentId: string | undefined): Promise<string> {
    const sessionId = input.sessionId;
    try {
      const session = await this.client.projects.getSession(projectId, sessionId);
      if (readString(session, "status") === "archived") {
        throw new Error("session_archived: Archived sessions cannot accept new runs. Create or select an active session.");
      }
      return sessionId;
    } catch (error) {
      if (isSessionArchivedError(error)) throw error;
      if (!isWaggleNotFoundError(error)) throw error;
      const request: CreateProjectSessionRequest = {
        id: sessionId,
        agentPackageId: input.agentPackageId,
        agentPackageVersion: input.packageRef?.version,
        actorRef: `user:${input.actorUserId}`,
        metadata: toJsonObject({ productIntegrationId: input.productIntegrationId, productSessionId: input.sessionId, packageRef: input.packageRef, agentId }),
      };
      await this.client.projects.createSession(projectId, request);
      return sessionId;
    }
  }

  private async observeResolvedSurfaces(runId: string): Promise<void> {
    if (process.env.HONEYDO_WAGGLE_OBSERVE_SURFACES !== "true") return;
    await Promise.allSettled([this.client.runs.providerSurface(runId), this.client.runs.runModelSurface(runId)]);
  }
}

function isSessionArchivedError(error: unknown): boolean {
  return error instanceof Error && error.message.includes("session_archived");
}

function isWaggleNotFoundError(error: unknown): boolean {
  if (error instanceof WaggleNotFoundError) return true;
  if (typeof error === "object" && error !== null && "status" in error && error.status === 404) return true;
  return error instanceof Error && /\b404\b|not found/i.test(error.message);
}

export class HttpWaggleRunGateway implements WaggleRunGateway {
  constructor(private readonly client = new WaggleClient()) {}

  async createRun(input: CreateWaggleRunInput): Promise<CreateWaggleRunResult> {
    const run = await this.client.createRun(input);
    await this.client.executeRun(run.runId);
    return run;
  }

  getRun(runId: string): Promise<WaggleRunGatewayStatus> {
    return this.client.getRun(runId);
  }

  cancelRun(runId: string): Promise<WaggleRunGatewayStatus> {
    return this.client.cancelRun(runId);
  }

  streamRunEvents(runId: string): AsyncIterable<WaggleRunEvent> {
    return this.client.streamRunEvents(runId);
  }
}

export function createDefaultWaggleRunGateway(options: SdkWaggleRunGatewayOptions & { httpClient?: WaggleClient } = {}): WaggleRunGateway {
  if (process.env.HONEYDO_WAGGLE_GATEWAY === "http") {
    return new HttpWaggleRunGateway(options.httpClient ?? new WaggleClient());
  }
  return new SdkWaggleRunGateway(options);
}

function toJsonObject(value: Record<string, unknown>): JsonObject {
  return JSON.parse(JSON.stringify(value)) as JsonObject;
}

function readString(value: JsonObject, key: string): string | undefined {
  const candidate: JsonValue | undefined = value[key];
  return typeof candidate === "string" ? candidate : undefined;
}

function normalizeStartStatus(status: string): WaggleRunStartResult["status"] {
  return status === "queued" ? "queued" : "started";
}

function normalizeRunStatus(status: string | undefined): WaggleRunStatus["status"] {
  if (status === "queued" || status === "started" || status === "running" || status === "completed" || status === "failed" || status === "cancelled") {
    return status;
  }
  return "running";
}

function resolveHoneydoAgentId(input: CreateWaggleRunInput): string | undefined {
  return input.agentId ?? process.env.HONEYDO_WAGGLE_AGENT_ID;
}

function normalizeSdkRunEvent(event: ParsedRunEvent, fallbackRunId: string): WaggleRunEvent | undefined {
  if (!isRunEvent(event)) return undefined;
  return {
    id: event.id,
    runId: event.runId || fallbackRunId,
    sessionId: event.sessionId,
    sequence: event.sequence,
    type: event.type,
    payload: event.payload,
    visibility: event.visibility,
    createdAt: event.timestamp,
  };
}

function isRunEvent(event: ParsedRunEvent): event is RunEvent {
  return "runId" in event && typeof event.runId === "string" && "payload" in event;
}
