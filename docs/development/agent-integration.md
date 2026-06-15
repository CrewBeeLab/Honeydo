# Waggle Integration Contract

Waggle is CrewBeeLab's external reusable Agent Harness repository. Honeydo does not implement Waggle in this repo and does not import PI directly. Honeydo integrates Waggle through `@crewbeelab/waggle-sdk` behind `WaggleRunGateway`, keeps local run projection behind `AgentRunRepository`, and exposes only `AgentHarnessPort` to product BFF code.

## 1. Ownership split

Honeydo owns:

- Web UI
- Fastify product API
- Domain services and deterministic ActionPlan executor
- Product database schema
- Internal Agent Tool API
- Waggle callbacks
- Honeydo ProductIntegration and CAP v0.2 AgentPackages
- `AgentRunRepository` local run/event/tool-call projection

Waggle owns:

- Agent run loop
- PI runtime adapter
- Agent package loading
- Tool Proxy and Permission Guard
- Model gateway
- Sandbox runner
- Run events and traces
- Package eval execution

## 2. Stable Waggle API expected by Honeydo

Honeydo uses `@crewbeelab/waggle-sdk` for production integration. `WaggleRunGateway` is SDK-first and keeps the low-level HTTP shape below as a fallback protocol reference for legacy/local Waggle deployments.

SDK run creation uses Waggle's Project/session-bound API and then explicitly lets Waggle/PI execute the run:

```ts
const client = createWaggleClient({ baseUrl, auth })
await client.projects.upsert({ displayName: "Honeydo Agent Project", external: { provider: "honeydo", tenantRef: workspaceId, projectRef: "default" } })
await client.projects.createSession(projectId, { id: sessionId, agentPackageId: "honeydo.todo-manager", actorRef: `user:${actorUserId}` })
const run = await client.runs.createForSession({
  sessionId,
  agentPackageId: "honeydo.todo-manager",
  agentId,
  input,
  runOptions: { stream: true, idempotencyKey }
})
await client.runs.execute(run.id, { source: "honeydo_api" })
```

Runtime switches:

- `HONEYDO_WAGGLE_CREATE_RUN=true` enables remote run creation from Agent messages.
- `HONEYDO_WAGGLE_GATEWAY=http` forces the legacy HTTP fallback.
- `WAGGLE_URL` / `WAGGLE_TOKEN` configure the SDK client.
- `HONEYDO_WAGGLE_CALLBACK_BASE_URL` configures callback URLs sent to Waggle.

Legacy HTTP fallback protocol:

```http
POST /waggle/v1/sessions/{sessionId}/runs
POST /waggle/v1/runs/{runId}/execute
GET  /waggle/v1/runs/{runId}
POST /waggle/v1/runs/{runId}/cancel
GET  /waggle/v1/runs/{runId}/events
```

Run creation shape:

```json
{
  "productIntegrationId": "honeydo",
  "agentPackageId": "honeydo.todo-manager",
  "sessionId": "session_123",
  "workspaceId": "ws_1",
  "actorUserId": "user_1",
  "input": { "message": "帮我把会议内容整理成待办" },
  "context": { "currentRoute": "/todos", "visibleTodoIds": [] },
  "packageRef": {
    "source": "honeydo-repo",
    "path": "agent/packages/honeydo.todo-manager",
    "version": "0.3.0"
  },
  "callbackUrl": "http://honeydo/internal/waggle-callbacks/v1/runs/run_123/events"
}
```

## 3. PI boundary

Waggle may use PI internally, but Honeydo only depends on Waggle APIs.

Required Waggle runtime behavior for Honeydo AgentPackages:

```text
PI built-in tools disabled
custom tools limited to Honeydo Internal Agent Tool API
package loaded from signed/read-only Honeydo ProductIntegration and AgentPackage sources
tool calls passed through Waggle PermissionGuard
run-scoped RunPermissionBoundary attached to tool calls
per-run sandbox enforced by Waggle
```

Honeydo code must not create PI sessions, load PI resources or grant PI file/shell/network tools.

## 3.1 Honeydo adapter boundaries

```text
Agent routes
  -> AgentHarnessPort
  -> Waggle-backed harness service
       -> AgentRunRepository      # local Honeydo run/event projection
       -> WaggleRunGateway        # outbound @crewbeelab/waggle-sdk / Waggle API boundary
```

`AgentRunRepository` never calls Waggle. `WaggleRunGateway` never writes Todo/Doc business data. `AgentHarnessPort` is the only dependency surface visible to `/api/v1/agent/*` routes.

## 4. Callback boundary

Waggle reports product-safe events to Honeydo:

```http
POST  /internal/waggle-callbacks/v1/runs/{runId}/events
PATCH /internal/waggle-callbacks/v1/runs/{runId}/status
```

Honeydo persists or forwards only safe, redacted events to the Web SSE stream.

## 5. ProductIntegration and AgentPackage boundary

Honeydo owns the CAP v0.2 source definitions because they are product-specific:

- `agent/product-integrations/honeydo/product-integration.yaml`
- `agent/product-integrations/honeydo/tools.yaml`
- `agent/packages/honeydo.todo-manager/*`
- `agent/packages/honeydo.decision-council/*`
- `agent/packages/honeydo.docs-assistant/*`
- `agent/packages/honeydo.chat-assistant/*`

Each AgentPackage defines exactly one business capability. Waggle may compile these CAP v0.2 sources into current Waggle manifests, but the agent cannot modify its own package, tools, prompts, policies or runtime configuration.

Shared card schemas live under `agent/honeydo-agent`; integration uses `productIntegrationId + agentPackageId + packageRef`, not a single agent with mode routing.
