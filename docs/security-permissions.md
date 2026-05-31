# PlanBee Security and Permission Model v0.3

## 1. Red lines

Agent and Waggle must not directly access:

- PlanBee PostgreSQL database
- Redis
- MinIO admin/API except through PlanBee backend-owned object APIs
- PlanBee source tree
- `.env`, service tokens, model provider keys or runtime config
- shell, arbitrary filesystem tools or arbitrary network fetch tools
- frontend CRUD APIs

## 2. Capability levels

| Level | Name | Examples | AgentPackage access |
| --- | --- | --- | --- |
| L0 | pure reasoning | summarize, classify, draft text | allowed |
| L1 | read query | `todos.search`, `todos.get` | allowed |
| L2 | candidate generation | `todos.build_candidate`, `dedupe.check` | allowed |
| L3 | pending plan creation | `action_plans.create` | allowed |
| L4 | product writes | create/update/delete/merge/complete | backend executor only |
| L5 | system admin | prompt/tool/policy/config updates | denied |

## 3. Tool-call enforcement

Every internal tool call must be checked against:

1. Waggle service identity.
2. Run-scoped RunPermissionBoundary.
3. AgentPackage manifest.
4. Package policy.
5. Workspace and actor scope.
6. Tool allow/deny list.
7. Input schema.
8. Idempotency key.
9. Confirmation policy.
10. Audit logging.

The current scaffold validates service token when `PLANBEE_AGENT_TOOL_TOKEN` is set, agent id and idempotency. Production work must enforce the full list above.

## 4. Confirmation policy

Agent tools may create pending ActionPlans only. User confirmation is required before product writes.

Agent behavior settings are frontend/user-facing configuration only. `writeConfirmationRequired` is a hard product invariant and must remain `true`; the Agent Tool API must not expose settings mutation tools.

High-risk operations require stronger UI:

- delete Todo: second confirmation; archive is preferred default
- merge Todos: second confirmation with merge preview
- overwrite/update: show old/new values
- create doc: preview before save
- link doc: user confirmation

## 5. Public route guard

Public ingress must block `/internal/*`. Only in-cluster Waggle services may reach:

```text
/internal/agent-tools/v1/*
/internal/waggle-callbacks/v1/*
```

Developer APIs under `/dev/api/v1/*` require Settings Developer Mode and must redact prompt/tool/run secrets.

## 6. Current scaffold safeguards

The framework scaffold currently enforces these safety boundaries in code:

- Internal Agent tools validate service token when `PLANBEE_AGENT_TOOL_TOKEN` is configured.
- Internal Agent tools reject callers outside the `planbee.*` AgentPackage allowlist and duplicate idempotency keys.
- Agent tools do not expose direct product-write tools or `action_plans.execute_confirmed`.
- Settings Agent behavior updates keep `writeConfirmationRequired=true` and clamp unsafe dedupe thresholds.
- Council skill settings only toggle skill enablement in the scaffold and do not grant Todo mutation capability.

Production work still needs signed RunPermissionBoundary, workspace authorization, persistent audit logs, callback signatures and ingress enforcement.
