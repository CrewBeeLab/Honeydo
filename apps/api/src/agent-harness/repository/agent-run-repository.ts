import type { AgentRunEventRecord, AgentRunRecord, HoneydoProductStore } from "../../product-store/product-store";
import { createTimestampedId } from "../../shared/ids";
import { nowIso } from "../../shared/time";

export interface AppendAgentRunEventInput {
  run: AgentRunRecord;
  eventType: string;
  payload: Record<string, unknown>;
}

export interface AgentRunRepository {
  createRun(run: AgentRunRecord): void;
  getRun(agentRunId: string): AgentRunRecord | undefined;
  updateRun(run: AgentRunRecord): void;
  appendEvent(input: AppendAgentRunEventInput): AgentRunEventRecord;
  listEvents(agentRunId: string): AgentRunEventRecord[];
}

export class ProductStoreAgentRunRepository implements AgentRunRepository {
  constructor(private readonly productStore: Pick<HoneydoProductStore, "agentRuns" | "agentRunEvents">) {}

  createRun(run: AgentRunRecord): void {
    this.productStore.agentRuns.set(run.id, run);
  }

  getRun(agentRunId: string): AgentRunRecord | undefined {
    return this.productStore.agentRuns.get(agentRunId);
  }

  updateRun(run: AgentRunRecord): void {
    this.productStore.agentRuns.set(run.id, run);
  }

  appendEvent(input: AppendAgentRunEventInput): AgentRunEventRecord {
    const event: AgentRunEventRecord = {
      id: createTimestampedId("agent_run_event"),
      workspaceId: input.run.workspaceId,
      agentRunId: input.run.id,
      eventType: input.eventType,
      payload: input.payload,
      createdAt: nowIso(),
    };
    this.productStore.agentRunEvents.set(event.id, event);
    return event;
  }

  listEvents(agentRunId: string): AgentRunEventRecord[] {
    return Array.from(this.productStore.agentRunEvents.values())
      .filter((event) => event.agentRunId === agentRunId)
      .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime());
  }
}
