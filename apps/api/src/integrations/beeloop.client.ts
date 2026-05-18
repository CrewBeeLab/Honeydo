export type PlanBeeBeeLoopAgentPackageId = "planbee.todo-manager" | "planbee.decision-council" | "planbee.docs-assistant" | "planbee.chat-assistant";

export interface BeeLoopRunRequest {
  productIntegrationId: "planbee";
  agentPackageId: PlanBeeBeeLoopAgentPackageId;
  sessionId: string;
  workspaceId: string;
  actorUserId: string;
  input: Record<string, unknown>;
  context?: Record<string, unknown>;
  stream?: boolean;
  callbackUrl?: string;
  packageRef?: {
    source: "planbee-repo";
    path: `agent/packages/${PlanBeeBeeLoopAgentPackageId}`;
    version: string;
  };
}

export interface BeeLoopRunStartResult {
  runId: string;
  status: "started" | "queued";
  eventsUrl?: string;
}

export interface BeeLoopRunStatus {
  runId: string;
  status: "queued" | "started" | "running" | "completed" | "failed" | "cancelled";
}

export class BeeLoopClient {
  constructor(
    private readonly baseUrl = process.env.BEELOOP_BASE_URL ?? process.env.HARNESS_BASE_URL ?? "http://localhost:5000",
    private readonly serviceToken = process.env.BEELOOP_SERVICE_TOKEN ?? process.env.HARNESS_SERVICE_TOKEN,
  ) {}

  async createRun(request: BeeLoopRunRequest): Promise<BeeLoopRunStartResult> {
    if (!this.serviceToken) {
      return { runId: `mock_run_${Date.now()}`, status: "started" };
    }

    const response = await fetch(`${this.baseUrl}/beeloop/v1/sessions/${encodeURIComponent(request.sessionId)}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.serviceToken}`,
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`BeeLoop run failed: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<BeeLoopRunStartResult>;
  }

  async getRun(runId: string): Promise<BeeLoopRunStatus> {
    return this.request<BeeLoopRunStatus>(`/beeloop/v1/runs/${runId}`);
  }

  async cancelRun(runId: string): Promise<BeeLoopRunStatus> {
    return this.request<BeeLoopRunStatus>(`/beeloop/v1/runs/${runId}/cancel`, { method: "POST" });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (!this.serviceToken) {
      throw new Error("BeeLoop service token is required for this operation.");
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
      throw new Error(`BeeLoop request failed: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  }
}
