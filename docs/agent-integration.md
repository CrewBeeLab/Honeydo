# Waggle Integration Contract v0.3

Waggle is CrewBeeLab's external reusable Agent Harness repository. Honeydo does not implement Waggle in this repo and does not import PI directly.

## 1. Ownership split

Honeydo owns:

- Web UI
- Fastify product API
- Domain services and deterministic ActionPlan executor
- Product database schema
- Internal Agent Tool API
- Waggle callbacks
- Honeydo ProductIntegration and CAP v0.2 AgentPackages

Waggle owns:

- Agent run loop
- PI runtime adapter
- Agent package loading
- Tool proxy and permission guard
- Model gateway
- Sandbox runner
- Run events and traces
- Package eval execution

## 2. Stable Waggle API expected by Honeydo

```http
POST /waggle/v1/sessions/{sessionId}/runs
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
  "callbackUrl": "http://honeydo-api/internal/waggle-callbacks/v1/runs/run_123/events"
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

Each AgentPackage defines exactly one business capability. Waggle may compile these CAP v0.2 sources into Waggle v0.6 JSON manifests, but the agent cannot modify its own package, tools, prompts, policies or runtime configuration.

Shared card schemas live under `agent/honeydo-agent`; integration uses `productIntegrationId + agentPackageId + packageRef`, not a single agent with mode routing.
