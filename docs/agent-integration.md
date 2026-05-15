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
- PlanBeeAgent SaaA package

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
POST /beeloop/v1/runs
GET  /beeloop/v1/runs/{runId}
POST /beeloop/v1/runs/{runId}/cancel
GET  /beeloop/v1/runs/{runId}/events
```

Run creation shape:

```json
{
  "agentId": "planbee-agent",
  "mode": "todo_manager",
  "sessionId": "session_123",
  "workspaceId": "ws_1",
  "actorUserId": "user_1",
  "input": { "message": "帮我把会议内容整理成待办" },
  "context": { "currentRoute": "/todos", "visibleTodoIds": [] },
  "packageRef": {
    "source": "planbee-repo",
    "path": "agent/planbee-agent",
    "version": "0.3.0"
  },
  "callbackUrl": "http://planbee-api/internal/harness-callbacks/v1/runs/run_123/events"
}
```

## 3. PI boundary

BeeLoop may use PI internally, but PlanBee only depends on BeeLoop APIs.

Required BeeLoop runtime behavior for PlanBeeAgent:

```text
PI built-in tools disabled
custom tools limited to PlanBee Internal Agent Tool API
package loaded from signed/read-only PlanBeeAgent package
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

## 5. PlanBeeAgent package boundary

`agent/planbee-agent` belongs in PlanBee because it is product-specific:

- `agent.manifest.yaml`
- prompts
- tool manifests
- permission / confirmation / sandbox policies
- UI card schemas
- memory scope
- evals

BeeLoop may load this package, but PlanBeeAgent cannot modify its own package, tools, prompts, policies or runtime configuration.
