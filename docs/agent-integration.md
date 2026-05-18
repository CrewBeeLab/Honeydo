# BeeLoop Integration Contract v0.3

BeeLoop is CrewBeeLab's external reusable Agent Harness repository. PlanBee does not implement BeeLoop in this repo and does not import PI directly.

## 1. Ownership split

PlanBee owns:

- Web UI
- Fastify product API
- Domain services and deterministic ActionPlan executor
- Product database schema
- Internal Agent Tool API
- Harness callbacks
- PlanBee ProductIntegration and CAP v0.2 AgentPackages

BeeLoop owns:

- Agent run loop
- PI runtime adapter
- Agent package loading
- Tool proxy and permission guard
- Model gateway
- Sandbox runner
- Run events and traces
- Package eval execution

## 2. Stable BeeLoop API expected by PlanBee

```http
POST /beeloop/v1/sessions/{sessionId}/runs
GET  /beeloop/v1/runs/{runId}
POST /beeloop/v1/runs/{runId}/cancel
GET  /beeloop/v1/runs/{runId}/events
```

Run creation shape:

```json
{
  "productIntegrationId": "planbee",
  "agentPackageId": "planbee.todo-manager",
  "sessionId": "session_123",
  "workspaceId": "ws_1",
  "actorUserId": "user_1",
  "input": { "message": "帮我把会议内容整理成待办" },
  "context": { "currentRoute": "/todos", "visibleTodoIds": [] },
  "packageRef": {
    "source": "planbee-repo",
    "path": "agent/packages/planbee.todo-manager",
    "version": "0.3.0"
  },
  "callbackUrl": "http://planbee-api/internal/harness-callbacks/v1/runs/run_123/events"
}
```

## 3. PI boundary

BeeLoop may use PI internally, but PlanBee only depends on BeeLoop APIs.

Required BeeLoop runtime behavior for PlanBee AgentPackages:

```text
PI built-in tools disabled
custom tools limited to PlanBee Internal Agent Tool API
package loaded from signed/read-only PlanBee ProductIntegration and AgentPackage sources
tool calls passed through BeeLoop PermissionGuard
run-scoped capability token attached to tool calls
per-run sandbox enforced by BeeLoop
```

PlanBee code must not create PI sessions, load PI resources or grant PI file/shell/network tools.

## 4. Callback boundary

BeeLoop reports product-safe events to PlanBee:

```http
POST  /internal/harness-callbacks/v1/runs/{runId}/events
PATCH /internal/harness-callbacks/v1/runs/{runId}/status
```

PlanBee persists or forwards only safe, redacted events to the Web SSE stream.

## 5. ProductIntegration and AgentPackage boundary

PlanBee owns the CAP v0.2 source definitions because they are product-specific:

- `agent/product-integrations/planbee/product-integration.yaml`
- `agent/product-integrations/planbee/tools.yaml`
- `agent/packages/planbee.todo-manager/*`
- `agent/packages/planbee.decision-council/*`
- `agent/packages/planbee.docs-assistant/*`
- `agent/packages/planbee.chat-assistant/*`

Each AgentPackage defines exactly one business capability. BeeLoop may compile these CAP v0.2 sources into BeeLoop v0.5 JSON manifests, but the agent cannot modify its own package, tools, prompts, policies or runtime configuration.

Legacy `agent/planbee-agent` files remain as migration reference only; new integration should use `productIntegrationId + agentPackageId + packageRef`, not a single agent with mode routing.
