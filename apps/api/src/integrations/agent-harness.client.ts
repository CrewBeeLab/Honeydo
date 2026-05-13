export interface AgentRunRequest {
  agentId: "planbee-agent";
  mode: "todo_manager" | "decision_council" | "doc_summarizer";
  sessionId: string;
  workspaceId: string;
  actorUserId: string;
  input: Record<string, unknown>;
  context?: Record<string, unknown>;
  stream?: boolean;
  callbackUrl?: string;
}

export interface AgentRunResponse {
  runId: string;
  status: "started" | "queued";
  eventsUrl?: string;
}

export class AgentHarnessClient {
  constructor(
    private readonly baseUrl = process.env.HARNESS_BASE_URL ?? "http://localhost:5000",
    private readonly serviceToken = process.env.HARNESS_SERVICE_TOKEN,
  ) {}

  async createRun(request: AgentRunRequest): Promise<AgentRunResponse> {
    if (!this.serviceToken) {
      return { runId: `mock_run_${Date.now()}`, status: "started" };
    }

    const response = await fetch(`${this.baseUrl}/harness/v1/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.serviceToken}`,
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Harness run failed: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<AgentRunResponse>;
  }
}
