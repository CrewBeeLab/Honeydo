import { createWaggleClient, type WaggleClient as CrewBeeWaggleClient } from "@crewbeelab/waggle-sdk/client";
import type { CreateProjectRunRequest, JsonObject, JsonValue } from "@crewbeelab/waggle-sdk/contracts";
import { WaggleClient, type WaggleRunRequest, type WaggleRunStartResult, type WaggleRunStatus } from "../../integrations/waggle.client";
import { buildHoneydoRunModelRequestFromEnv, buildHoneydoRunProviderRequest, getHoneydoProviderRequirement } from "../honeydo-waggle-surface";
import { ensureHoneydoWaggleSetup } from "./honeydo-waggle-setup";

export type CreateWaggleRunInput = WaggleRunRequest;
export type CreateWaggleRunResult = WaggleRunStartResult;
export type WaggleRunGatewayStatus = WaggleRunStatus;

export interface WaggleRunGateway {
  createRun(input: CreateWaggleRunInput): Promise<CreateWaggleRunResult>;
  getRun(runId: string): Promise<WaggleRunGatewayStatus>;
  cancelRun(runId: string): Promise<WaggleRunGatewayStatus>;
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

type HoneydoCreateProjectRunRequest = CreateProjectRunRequest & {
  modelRequest?: JsonObject;
};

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
    const setup = await ensureHoneydoWaggleSetup(this.client, input);
    const providerBaseUrl = process.env.HONEYDO_WAGGLE_PROVIDER_BASE_URL ?? buildDefaultProviderBaseUrl();
    const request: HoneydoCreateProjectRunRequest = {
      projectId: setup.project?.projectId,
      project: setup.project ? undefined : {
        displayName: this.projectDisplayName,
        templateId: this.projectTemplateId,
        externalRef: `${input.productIntegrationId}:${input.workspaceId}:${this.projectRef}`,
        external: {
          provider: input.productIntegrationId,
          tenantRef: input.workspaceId,
          projectRef: this.projectRef,
          externalRef: `${input.productIntegrationId}:${input.workspaceId}:${this.projectRef}`,
        },
        metadata: toJsonObject({
          productId: input.productIntegrationId,
          productSessionId: input.sessionId,
          sdkPackage: "@crewbeelab/waggle-sdk",
          providerProtocol: "http-provider-protocol",
          providerBaseUrl,
        }),
        policy: {
          memorySharing: "within_project",
          artifactSharing: "within_project",
          defaultAccessMode: "staged_write",
          confirmation: { defaultDecision: "product_confirmation_required", destructiveWrite: "deny", shellCommand: "deny", businessEffect: "product_confirmation_required", confirmationOwner: "product" },
          capabilities: { filesystem: "staged_write", shell: "deny", network: "product_only" },
        },
      },
      agentPackageId: input.agentPackageId,
      actorRef: `user:${input.actorUserId}`,
      input: toJsonObject({
        ...input.input,
        productIntegrationId: input.productIntegrationId,
        productSessionId: input.sessionId,
        packageRef: input.packageRef,
      }),
      providerRequest: input.providerRequest ?? buildHoneydoRunProviderRequest(input.agentPackageId, toJsonObject({ providerBaseUrl, toolProviderBaseUrl: process.env.HONEYDO_AGENT_TOOL_API_BASE_URL, providerRequirement: getHoneydoProviderRequirement(input.agentPackageId) })),
      modelRequest: input.modelRequest ?? buildHoneydoRunModelRequestFromEnv(),
      callback: input.callbackUrl ? { onEvent: input.callbackUrl } : undefined,
      external: {
        requestRef: input.idempotencyKey,
        featureArea: "honeydo-agent",
        labels: [input.agentPackageId],
      },
      idempotencyKey: input.idempotencyKey,
    };
    const run = await this.client.runs.create(request);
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

  private async observeResolvedSurfaces(runId: string): Promise<void> {
    if (process.env.HONEYDO_WAGGLE_OBSERVE_SURFACES !== "true") return;
    await Promise.allSettled([this.client.runs.providerSurface(runId), this.client.runs.runModelSurface(runId)]);
  }
}

function buildDefaultProviderBaseUrl(): string | undefined {
  const baseUrl = process.env.HONEYDO_AGENT_TOOL_API_BASE_URL?.replace(/\/$/, "");
  return baseUrl ? `${baseUrl}/waggle-provider/v1` : undefined;
}

export class HttpWaggleRunGateway implements WaggleRunGateway {
  constructor(private readonly client = new WaggleClient()) {}

  createRun(input: CreateWaggleRunInput): Promise<CreateWaggleRunResult> {
    return this.client.createRun(input);
  }

  getRun(runId: string): Promise<WaggleRunGatewayStatus> {
    return this.client.getRun(runId);
  }

  cancelRun(runId: string): Promise<WaggleRunGatewayStatus> {
    return this.client.cancelRun(runId);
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
