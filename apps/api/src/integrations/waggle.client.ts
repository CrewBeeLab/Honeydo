import type { JsonObject, RunProviderRequest } from "@crewbeelab/waggle-sdk/contracts";

export type HoneydoWaggleAgentPackageId = "honeydo.todo-manager" | "honeydo.decision-council" | "honeydo.docs-assistant" | "honeydo.chat-assistant";

export interface WaggleRunRequest {
  productIntegrationId: "honeydo";
  agentPackageId: HoneydoWaggleAgentPackageId;
  agentId?: string;
  sessionId: string;
  workspaceId: string;
  actorUserId: string;
  input: Record<string, unknown>;
  context?: Record<string, unknown>;
  providerRequest?: RunProviderRequest;
  modelRequest?: JsonObject;
  stream?: boolean;
  callbackUrl?: string;
  idempotencyKey?: string;
  packageRef?: {
    source: "honeydo-repo";
    path: `agent/packages/${HoneydoWaggleAgentPackageId}`;
    version: string;
  };
}

export interface WaggleRunStartResult {
  runId: string;
  status: "started" | "queued";
  projectId?: string;
  eventsUrl?: string;
}

export interface WaggleRunStatus {
  runId: string;
  status: "queued" | "started" | "running" | "completed" | "failed" | "cancelled";
}

export interface WaggleRunEvent {
  id: string;
  runId: string;
  sessionId?: string;
  sequence: number;
  type: string;
  payload: Record<string, unknown>;
  visibility: "product" | "dev_console" | "internal";
  createdAt: string;
}

export class WaggleClient {
  constructor(
    private readonly baseUrl = process.env.WAGGLE_URL ?? process.env.WAGGLE_BASE_URL ?? "http://127.0.0.1:8787",
    private readonly serviceToken = process.env.WAGGLE_TOKEN ?? process.env.WAGGLE_SERVICE_TOKEN,
  ) {}

  async createRun(request: WaggleRunRequest): Promise<WaggleRunStartResult> {
    if (!this.serviceToken) {
      throw new Error("Waggle service token is required for this operation.");
    }

    const response = await fetch(`${this.baseUrl}/waggle/v1/sessions/${encodeURIComponent(request.sessionId)}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.serviceToken}`,
      },
      body: JSON.stringify({
        ...request,
        agentId: request.agentId,
        agentPackageId: request.agentPackageId,
      }),
    });

    if (!response.ok) {
      throw new Error(`Waggle run failed: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<WaggleRunStartResult>;
  }

  async getRun(runId: string): Promise<WaggleRunStatus> {
    return this.request<WaggleRunStatus>(`/waggle/v1/runs/${runId}`);
  }

  async executeRun(runId: string): Promise<void> {
    await this.request<JsonObject>(`/waggle/v1/runs/${runId}/execute`, { method: "POST", body: JSON.stringify({ source: "honeydo_api" }) });
  }

  async cancelRun(runId: string): Promise<WaggleRunStatus> {
    return this.request<WaggleRunStatus>(`/waggle/v1/runs/${runId}/cancel`, { method: "POST" });
  }

  async *streamRunEvents(runId: string): AsyncIterable<WaggleRunEvent> {
    const response = await this.request<{ events?: unknown[] }>(`/waggle/v1/runs/${runId}/events`);
    for (const event of response.events ?? []) {
      const normalized = normalizeRunEvent(event, runId);
      if (normalized) yield normalized;
    }
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (!this.serviceToken) {
      throw new Error("Waggle service token is required for this operation.");
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.serviceToken}`,
        ...init.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`Waggle request failed: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  }
}

function normalizeRunEvent(value: unknown, fallbackRunId: string): WaggleRunEvent | undefined {
  if (!isRecord(value)) return undefined;
  const id = readString(value, "id") ?? `${fallbackRunId}:${readNumber(value, "sequence") ?? 0}:${readString(value, "type") ?? "event"}`;
  const type = readString(value, "type");
  if (!type) return undefined;
  const sequence = readNumber(value, "sequence") ?? 0;
  const payload = readRecord(value, "payload") ?? {};
  const visibility = readVisibility(value, "visibility") ?? "product";
  const createdAt = readString(value, "timestamp") ?? readString(value, "createdAt") ?? new Date(0).toISOString();
  return { id, runId: readString(value, "runId") ?? fallbackRunId, sessionId: readString(value, "sessionId"), sequence, type, payload, visibility, createdAt };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: Record<string, unknown>, key: string): string | undefined {
  const candidate = value[key];
  return typeof candidate === "string" ? candidate : undefined;
}

function readNumber(value: Record<string, unknown>, key: string): number | undefined {
  const candidate = value[key];
  return typeof candidate === "number" ? candidate : undefined;
}

function readRecord(value: Record<string, unknown>, key: string): Record<string, unknown> | undefined {
  const candidate = value[key];
  return isRecord(candidate) ? candidate : undefined;
}

function readVisibility(value: Record<string, unknown>, key: string): WaggleRunEvent["visibility"] | undefined {
  const candidate = value[key];
  return candidate === "product" || candidate === "dev_console" || candidate === "internal" ? candidate : undefined;
}
