# PlanBee Security and Permission Model v0.2

## 1. Red lines

Agent and BeeLoop must not directly access:

- PlanBee PostgreSQL database
- Redis
- MinIO admin/API except through PlanBee backend-owned object APIs
- PlanBee source tree
- `.env`, service tokens, model provider keys or runtime config
- shell, arbitrary filesystem tools or arbitrary network fetch tools
- frontend CRUD APIs

## 2. Capability levels

| Level | Name | Examples | PlanBeeAgent access |
| --- | --- | --- | --- |
| L0 | pure reasoning | summarize, classify, draft text | allowed |
| L1 | read query | `todos.search`, `todos.get` | allowed |
| L2 | candidate generation | `todos.build_candidate`, `dedupe.check` | allowed |
| L3 | pending plan creation | `action_plans.create` | allowed |
| L4 | product writes | create/update/delete/merge/complete | backend executor only |
| L5 | system admin | prompt/tool/policy/config updates | denied |

## 3. Tool-call enforcement

Every internal tool call must be checked against:

1. BeeLoop service identity.
2. Run-scoped capability token.
3. Agent package manifest.
4. Mode policy.
5. Workspace and actor scope.
6. Tool allow/deny list.
7. Input schema.
8. Idempotency key.
9. Confirmation policy.
10. Audit logging.

The current scaffold validates service token when `PLANBEE_AGENT_TOOL_TOKEN` is set, agent id and idempotency. Production work must enforce the full list above.

## 4. Confirmation policy

Agent tools may create pending ActionPlans only. User confirmation is required before product writes.

High-risk operations require stronger UI:

- delete Todo: second confirmation; archive is preferred default
- merge Todos: second confirmation with merge preview
- overwrite/update: show old/new values
- create doc: preview before save
- link doc: user confirmation

## 5. Public route guard

Public ingress must block `/internal/*`. Only in-cluster BeeLoop services may reach:

```text
/internal/agent-tools/v1/*
/internal/harness-callbacks/v1/*
```

Developer APIs under `/dev/api/v1/*` require Settings Developer Mode and must redact prompt/tool/run secrets.
