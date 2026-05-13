# PlanBee API Contracts

PlanBee exposes two API classes with different callers and security assumptions.

## Frontend APIs

Canonical namespace: `/api/v1/*`.

These APIs are called by `apps/web` and return UI-friendly resources, cards, and errors.

Families:

- `/api/v1/todos`
- `/api/v1/docs`
- `/api/v1/dedupe`
- `/api/v1/agent`
- `/api/v1/agent/action-plans`
- `/api/v1/council`
- `/api/v1/settings`

Compatibility aliases under `/api/*` exist in the MVP scaffold for PRD examples.

## Agent Tool APIs

Canonical namespace: `/internal/agent-tools/v1/*`.

These APIs are called only by Agent Harness. Browser access is forbidden.

Required headers in production:

```http
Authorization: Bearer <service-token>
X-Agent-Id: planbee-agent
X-Agent-Run-Id: run_123
X-Workspace-Id: ws_1
X-Actor-User-Id: user_1
X-Idempotency-Key: run_123:tool_call_456
```

Tools:

- `todos.search`
- `todos.get`
- `settings.get_taxonomy`
- `todos.build_candidate`
- `dedupe.check`
- `action_plans.create`
- `docs.draft_from_chat`
- `docs.draft_decision_note`
- `docs.propose_link_todos`

Tool APIs may create pending ActionPlans but must not execute unconfirmed writes.

## Harness callbacks

Namespace: `/internal/harness-callbacks/v1/*`.

- `POST /runs/{runId}/events`
- `PATCH /runs/{runId}/status`

## Developer APIs

Namespace: `/dev/api/v1/*`.

Developer APIs are for Settings Developer Mode only and should return redacted prompt/tool/run details.
