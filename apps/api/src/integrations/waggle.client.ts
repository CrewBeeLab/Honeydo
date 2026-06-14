import type { JsonObject, RunProviderRequest } from "@crewbeelab/waggle-sdk/contracts";

export type HoneydoWaggleAgentPackageId = "honeydo.todo-manager" | "honeydo.decision-council" | "honeydo.docs-assistant" | "honeydo.chat-assistant";

export interface WaggleRunRequest {
  productIntegrationId: "honeydo";
  agentPackageId: HoneydoWaggleAgentPackageId;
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
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Waggle run failed: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<WaggleRunStartResult>;
  }

  async getRun(runId: string): Promise<WaggleRunStatus> {
    return this.request<WaggleRunStatus>(`/waggle/v1/runs/${runId}`);
  }

  async cancelRun(runId: string): Promise<WaggleRunStatus> {
    return this.request<WaggleRunStatus>(`/waggle/v1/runs/${runId}/cancel`, { method: "POST" });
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
