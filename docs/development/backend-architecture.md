# Honeydo Backend Framework Design v0.3

Version: v0.3 framework/document alignment  
Scope: Honeydo repository only. Waggle is an external reusable Agent Harness repository and is not implemented in this project.

Canonical full V0.3 framework baseline: [`docs/development/backend-framework-v0.3.md`](./backend-framework-v0.3.md). This file is the compact backend/API/Harness boundary summary.

## 0. Final architecture

Honeydo is an Agent-native Web App with a controlled product backend:

```text
Honeydo Web
  -> Honeydo Backend API
  -> Honeydo Domain Services
  -> PostgreSQL / Redis / Object Storage

Honeydo Backend API
  -> external Waggle Agent Harness
  -> PI runtime adapter inside Waggle
  -> Honeydo ProductIntegration + AgentPackages
  -> Honeydo Internal Agent Tool API
  -> Honeydo Domain Services
```

Core rule: **Honeydo Backend owns business data. Waggle runs agents. Agent writes only become product writes through ActionPlan confirmation and deterministic backend execution.**

## 1. Technology baseline

| Layer | Decision |
| --- | --- |
| Language | TypeScript |
| Web | React + Vite |
| API framework | Fastify v5 |
| Schema boundary | Zod 4 and TypeScript contracts |
| ORM target | Prisma ORM |
| Database target | PostgreSQL 18 + pgvector |
| Queue/cache target | Redis 8 + BullMQ |
| Object storage target | MinIO / S3-compatible |
| Event stream | SSE from Honeydo API to Web |
| Reverse proxy | Caddy |
| Deployment baseline | Docker Compose current baseline; Helm/K3s future boundary |
| Agent runtime | Waggle external harness using PI adapter |
| Observability target | OpenTelemetry + structured logs |

The current API runtime uses a Prisma/PostgreSQL-backed ProductStore adapter only. In-memory stores are unit-test fixtures, not preview/runtime storage; file-backed storage has been removed.

Status labels used in this repository:

- `framework`: route/type/module exists with the correct product boundary.
- `mock`: in-memory or static behavior used to keep the framework executable.
- `target`: documented production contract that is not fully implemented yet.

## 2. Repository boundary

```text
apps/web                 React/Vite product UI
apps/api                 Fastify product backend and Internal Agent Tool API
apps/worker              Async worker boundary for embeddings, dedupe and docs jobs
packages/shared          Product DTOs and red-line constants
packages/db              Prisma/PostgreSQL schema boundary
packages/api-client      Typed frontend API client boundary
packages/ui-contracts    Persisted chat card contract boundary
packages/policy-contracts Capability/policy contract boundary
agent/product-integrations/honeydo Honeydo ProductIntegration consumed by Waggle
agent/packages/honeydo.* CAP v0.2 AgentPackages consumed by Waggle
agent/honeydo-agent      Honeydo Agent card schemas and package-level resources
infra/charts/honeydo     Honeydo Helm chart skeleton
infra                    Caddy/K3s/deployment helpers for Honeydo
docs                     Product, backend, API, security and deployment source of truth
tests/e2e                Playwright product acceptance tests
```

Waggle code must not be added to this repository. Honeydo may only define the expected Waggle API, callback contracts, ProductIntegration and AgentPackages.

## 3. API namespaces

| Namespace | Caller | Exposure | Auth model | Purpose |
| --- | --- | ---: | --- | --- |
| `/api/v1/*` | Honeydo Web | public | user session | Product frontend APIs |
| `/api/v1/agent/*` | Honeydo Web | public | user session | Agent chat BFF, ActionPlan confirmation, SSE |
| `/internal/agent-tools/v1/*` | Waggle | cluster-internal only | service token + RunPermissionBoundary | Agent capabilities |
| `/internal/waggle-callbacks/v1/*` | Waggle | cluster-internal only | signed callback / service token | Run events and tool events |
| `/dev/api/v1/*` | Settings Developer Mode | restricted | user + developer flag | Redacted traces and package/tool status |

Rules:

- Browser must not call `/internal/*`.
- Waggle must not call frontend CRUD APIs.
- Waggle and Honeydo AgentPackages must not connect to Honeydo DB, Redis, MinIO admin, file system, source tree or runtime config.

## 4. Honeydo Backend modules

```text
apps/api/src/
├─ main.ts                         Fastify app assembly
├─ modules/
│  ├─ todos/                       Todo CRUD/search/filter/complete/archive
│  ├─ docs/                        Markdown docs, drafts and Todo links
│  ├─ dedupe/                      Non-writing duplicate check API
│  ├─ agent/                       Agent chat BFF and SSE boundary
│  ├─ action-plans/                Confirm/cancel/revise/get ActionPlans
│  ├─ council/                     Advisory skill chat, no Todo writes
│  ├─ settings/                    Priority/type/Agent behavior/Council skill settings
│  ├─ dev/                         Developer Mode debug APIs
│  └─ waggle-callbacks/            Waggle callbacks
├─ internal-agent-tools/            Capability-oriented tool API
├─ domain/                          Domain services and deterministic executors
├─ integrations/                    Waggle/object-storage/embedding/event clients
├─ shared/                          Errors, idempotency, permissions
└─ product-store/                   Store contract, Prisma adapter and dev/test fixtures
```

## 5. Frontend API contract

Canonical frontend API list:

```http
GET    /api/v1/todos
POST   /api/v1/todos
GET    /api/v1/todos/{todoId}
PATCH  /api/v1/todos/{todoId}
POST   /api/v1/todos/{todoId}/complete
POST   /api/v1/todos/{todoId}/archive
DELETE /api/v1/todos/{todoId}

GET    /api/v1/docs
POST   /api/v1/docs
GET    /api/v1/docs/{docId}
PATCH  /api/v1/docs/{docId}
DELETE /api/v1/docs/{docId}
POST   /api/v1/docs/from-chat/draft
POST   /api/v1/docs/from-chat
POST   /api/v1/docs/{docId}/link-todo
DELETE /api/v1/docs/{docId}/link-todo/{todoId}

GET    /api/v1/agent/sessions
POST   /api/v1/agent/sessions
GET    /api/v1/agent/sessions/{sessionId}
POST   /api/v1/agent/sessions/{sessionId}/messages
GET    /api/v1/agent/sessions/{sessionId}/events
GET    /api/v1/agent/action-plans/{planId}
POST   /api/v1/agent/action-plans/{planId}/confirm
POST   /api/v1/agent/action-plans/{planId}/cancel
POST   /api/v1/agent/action-plans/{planId}/revise

GET    /api/v1/council/skills
GET    /api/v1/council/sessions
POST   /api/v1/council/sessions
POST   /api/v1/council/sessions/{sessionId}/messages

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
PATCH  /api/v1/settings/council-skills/{skillId}
```

Frontend APIs are UI/resource-oriented. They must not return service tokens, hidden prompts, model provider keys, raw package contents or internal tool credentials.

Agent and Council message submission is intentionally session-scoped. Top-level `/api/v1/agent/messages` and `/api/v1/council/messages` aliases are not canonical framework routes.

## 6. Internal Agent Tool API

Honeydo AgentPackage tools are capability-oriented, not CRUD endpoints:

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

Required production context:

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

The Agent Tool API intentionally does **not** expose `todos.create`, `todos.update`, `todos.delete`, `settings.update`, `database.query`, `shell.exec`, `fs.read`, `fs.write`, or `action_plans.execute_confirmed`.

Settings exposed to AgentPackages are read-only taxonomy/tool context. Settings mutation remains a frontend user action and must not be exposed through Agent tools.

## 7. ActionPlan safety boundary

State machine:

```text
drafting -> pending_confirmation
pending_confirmation -> cancelled | expired | confirmed
confirmed -> executing -> executed | failed
```

Implementation rules:

1. Agent tools can only create `pending_confirmation` ActionPlans.
2. User confirmation happens through `/api/v1/agent/action-plans/{planId}/confirm`.
3. Final writes are performed by Honeydo Backend deterministic executor code.
4. Delete, merge, overwrite and archive are medium/high risk and require explicit UI display; delete/merge/overwrite require second confirmation.
5. Executed, cancelled or expired plans cannot execute again.

## 8. Data ownership

Core product entities are Honeydo Backend-owned:

- User
- Workspace
- TodoItem
- MarkdownDocument
- DocumentTodoLink
- ChatSession
- ChatMessage
- AgentRun
- AgentActionPlan
- AgentAction
- DedupeMatch
- AdvisorSkill
- PriorityConfig
- TypeConfig
- AgentBehaviorConfig
- AuditLog

`packages/db/prisma/schema.prisma` is the persistence boundary. Waggle may reference IDs only through API/tool contracts and callbacks.

## 9. Honeydo ProductIntegration and AgentPackages

Honeydo uses CAP v0.2 source definitions:

```text
ProductIntegration + Tool Provider + AgentPackage prompt + Policy + Tool Bindings + Context + Evals
```

Packages:

| AgentPackage | Purpose | Write permission |
| --- | --- | --- |
| `honeydo.todo-manager` | Todo extraction, search, dedupe and ActionPlan proposal | only pending ActionPlans |
| `honeydo.decision-council` | Advisory decision assistance | no Todo writes |
| `honeydo.docs-assistant` | Markdown draft and link suggestions | draft/propose only |
| `honeydo.chat-assistant` | Low-risk route-aware chat and read/draft help | no write proposals |

## 10. Worker boundary

`apps/worker` is reserved for asynchronous Honeydo-owned jobs:

- `embedding.generate`
- `dedupe.batch_check`
- `doc.summarize`
- `chat.to_markdown`
- `agent_event.retry`
- `audit.archive`
- `object_export`

The worker may use Redis/BullMQ in production. It must not host Waggle runtime logic.

## 11. Deployment baseline

The current runnable product deployment baseline is Docker Compose. This repository keeps the Honeydo chart skeleton and Caddy routing rules as the future K3s/Helm boundary. Waggle remains external and should be installed from its own chart/repo when that boundary becomes active.

Honeydo workloads:

- `honeydo` application workload: Web UI, API, internal tool routes, Provider Protocol routes and internal async worker boundary packaged as one product application
- `migration-job`
- optional dependencies in customer/self-hosted installs: PostgreSQL, Redis, MinIO, Caddy

Ingress must block `/internal/*` from public access.

## 12. Acceptance checklist

The Honeydo repo is aligned with v0.3 when:

1. Web/API/Worker live in this repo; Waggle implementation does not.
2. API shell is Fastify and canonical frontend calls use `/api/v1/*`.
3. Internal Agent tools are separate and cannot execute confirmed writes.
4. ProductIntegration and `honeydo.*` AgentPackages declare tools, prompts, permissions, sandbox policy, cards, memory and evals.
5. Docs explicitly state Waggle is external, Honeydo owns product data and ActionPlan gates writes.
6. K3s/Helm/Caddy deployment docs and skeleton exist without embedding Waggle code.
7. Diagnostics, tests and build pass for the current Honeydo scaffold.

## 13. Current implementation state

The v0.3 scaffold currently aligns as follows:

| Area | Current state | Production gap |
| --- | --- | --- |
| Web/API/Worker repository split | framework | none for repo boundary |
| Frontend API namespace | framework/mock | persistence and full UI integration |
| Internal Agent Tool API namespace | framework/mock | RunPermissionBoundary enforcement and audit log persistence |
| ActionPlan confirmation executor | framework/tested | more action types, idempotent repository writes, second-confirm flows |
| Settings Agent behavior and Council skill APIs | framework/mock | persistent workspace settings and developer-mode guards |
| Waggle / PI integration | contract/client scaffold | real run streaming, resume, callback signatures and run trace persistence |
| DB schema | framework + initial runtime persistence | direct RepositoryBundle migration, richer migrations and seed data |
| Worker queues | scaffold | Redis/BullMQ processors |
