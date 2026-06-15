# Honeydo API Contracts v0.3

This document defines Honeydo-owned APIs. Waggle APIs are external and documented only as integration expectations.

## 1. API classes

| API | Caller | Route prefix | Public? | Purpose |
| --- | --- | --- | ---: | --- |
| Frontend API | Honeydo Web | `/api/v1/*` | yes | Business resources and UI cards |
| Agent BFF API | Honeydo Web | `/api/v1/agent/*` | yes | Agent sessions, messages, events, ActionPlan confirmation |
| Internal Agent Tool API | Waggle | `/internal/agent-tools/v1/*` | no | Product capabilities for Honeydo AgentPackages |
| Waggle Callback API | Waggle | `/internal/waggle-callbacks/v1/*` | no | Run/tool/card event ingestion |
| Developer API | Developer Mode UI | `/dev/api/v1/*` | restricted | Redacted package/tool/run diagnostics |

## 2. Frontend resource APIs

### Todos

```http
GET    /api/v1/todos
POST   /api/v1/todos
GET    /api/v1/todos/{todoId}
PATCH  /api/v1/todos/{todoId}
POST   /api/v1/todos/{todoId}/complete
POST   /api/v1/todos/{todoId}/archive
DELETE /api/v1/todos/{todoId}
POST   /api/v1/todos/{todoId}/link-doc        # target contract
DELETE /api/v1/todos/{todoId}/link-doc/{docId} # target contract
```

Manual user CRUD can call this API directly. Agent runs cannot.

### Docs

```http
GET    /api/v1/docs
POST   /api/v1/docs
GET    /api/v1/docs/{docId}
PATCH  /api/v1/docs/{docId}
DELETE /api/v1/docs/{docId}
POST   /api/v1/docs/from-chat/draft
POST   /api/v1/docs/from-chat
POST   /api/v1/docs/{docId}/link-todo
DELETE /api/v1/docs/{docId}/link-todo/{todoId}
```

### Agent BFF and ActionPlan confirmation

```http
GET    /api/v1/agent/sessions
POST   /api/v1/agent/sessions
GET    /api/v1/agent/sessions/{sessionId}
POST   /api/v1/agent/sessions/{sessionId}/messages
GET    /api/v1/agent/sessions/{sessionId}/events

GET    /api/v1/agent/action-plans/{planId}
POST   /api/v1/agent/action-plans/{planId}/confirm
POST   /api/v1/agent/action-plans/{planId}/cancel
POST   /api/v1/agent/action-plans/{planId}/revise
```

Only Honeydo Backend executes confirmed ActionPlans. Agent Tool API cannot execute final writes.

`POST /api/v1/agent/sessions/{sessionId}/messages` is the canonical Agent message entry. Top-level `/api/v1/agent/messages` aliases are not part of the framework contract.

### Council

```http
GET    /api/v1/council/skills
GET    /api/v1/council/sessions
POST   /api/v1/council/sessions
POST   /api/v1/council/sessions/{sessionId}/messages
GET    /api/v1/council/sessions/{sessionId}/events # target contract
POST   /api/v1/council/sessions/{sessionId}/summarize/draft # target contract
POST   /api/v1/council/sessions/{sessionId}/summarize/save  # target contract
```

Council must not create Todo ActionPlans or mutate Todos.

`POST /api/v1/council/sessions/{sessionId}/messages` is the canonical Council message entry. Top-level `/api/v1/council/messages` aliases are not part of the framework contract.

### Settings

```http
GET    /api/v1/settings
PATCH  /api/v1/settings
GET    /api/v1/settings/priorities
PATCH  /api/v1/settings/priorities
GET    /api/v1/settings/types
POST   /api/v1/settings/types
PATCH  /api/v1/settings/types/{typeId}
DELETE /api/v1/settings/types/{typeId}
GET    /api/v1/settings/agent-behavior
PATCH  /api/v1/settings/agent-behavior
GET    /api/v1/settings/council-skills
PATCH  /api/v1/settings/council-skills/{id}
```

Agent may read taxonomy through `settings.get_taxonomy` only. Agent cannot update settings.

Agent behavior settings must keep `writeConfirmationRequired=true`. The framework may clamp unsafe thresholds upward rather than accepting a configuration that weakens the confirmation/dedupe boundary.

## 3. Internal Agent Tool API

Required production headers:

```http
Authorization: Bearer <waggle-service-token>
X-Waggle-Run-Permission-Boundary-Id: <run-permission-boundary-id>
X-Waggle-Agent-Package-Id: honeydo.todo-manager
X-Waggle-Run-Id: run_123
X-Waggle-Workspace-Id: ws_1
X-Waggle-Actor-User-Id: user_1
X-Waggle-Session-Id: session_123
X-Waggle-Tool-Call-Id: toolcall_456
X-Waggle-Idempotency-Key: run_123:tool_call_456
```

Allowed tools:

```http
POST /internal/agent-tools/v1/todos.search
POST /internal/agent-tools/v1/todos.get
POST /internal/agent-tools/v1/settings.get_taxonomy
POST /internal/agent-tools/v1/todos.build_candidate
POST /internal/agent-tools/v1/dedupe.check
POST /internal/agent-tools/v1/action_plans.create
POST /internal/agent-tools/v1/docs.draft_from_chat
POST /internal/agent-tools/v1/docs.draft_decision_note
POST /internal/agent-tools/v1/docs.propose_link_todos
```

Denied by design:

```text
todos.create / todos.update / todos.delete / todos.complete / todos.archive
docs.save / settings.update / action_plans.execute_confirmed
database.query / shell.exec / fs.read / fs.write / http.fetch_any
```

## 4. Waggle callbacks

```http
POST  /internal/waggle-callbacks/v1/runs/{runId}/events
PATCH /internal/waggle-callbacks/v1/runs/{runId}/status
```

Expected event names:

- `run.started`
- `message.delta`
- `message.completed`
- `tool.call.started`
- `tool.call.completed`
- `tool.call.denied`
- `tool.call.failed`
- `permission.decision.recorded`
- `confirmation.requested`
- `confirmation.recorded`
- `card.created`
- `action_plan.created`
- `dedupe.match_found`
- `doc.draft_created`
- `run.succeeded`
- `run.completed`
- `run.failed`

Callbacks must be signed or service-token protected in production.

## 5. Developer APIs

```http
GET /dev/api/v1/product-integration/honeydo
GET /dev/api/v1/agent-packages
GET /dev/api/v1/tools
GET /dev/api/v1/runs
GET /dev/api/v1/action-plans/{planId}/trace
```

Developer APIs are not ordinary navigation. They must redact hidden prompts, provider keys and service tokens.
