# PlanBee Backend Architecture

Version: v0.1 Backend Architecture Draft  
Basis: `docs/product-positioning.md`, `docs/prd.md`, current Web implementation, and PlanBeeAgent SaaA package contract.

## Core conclusion

PlanBee Backend is the sole owner of PlanBee product data and business rules. Agent Harness is an independent reusable Agent runtime. PlanBeeAgent is a SaaA Agent Package loaded by Agent Harness and can operate PlanBee only through controlled internal Agent Tool APIs.

## 0. Architecture summary

PlanBee is converged to:

```text
Todos + Agent + Council + Docs
```

The backend must protect this loop:

```text
Natural language / meeting notes / ideas
  -> PlanBeeAgent understanding, candidates, dedupe, ActionPlan
  -> user confirms in Web UI
  -> PlanBee Backend deterministic executor writes data
  -> Todos / Docs / ChatSession / ActionPlan are persisted
  -> Web UI shows traceable results and recovery paths
```

Non-negotiable backend principles:

1. PlanBee Backend and Agent Harness are separate systems.
2. Frontend API and Agent Tool API are separate namespaces, callers, auth models, and contracts.
3. PlanBeeAgent is a broad SaaA package: profile + prompts + tool manifests + policies + card schemas + memory scope + evals.
4. Agent can propose writes, but cannot bypass user confirmation.
5. PlanBee Web and PlanBee API live in this repository; CrewBeeLab Agent Harness lives in a separate reusable repository and is expected to be PI-based first.

## 1. System boundary

```text
PlanBee repo
├─ apps/web                  React/Vite product UI
├─ apps/api                  Product backend, BFF, domain rules, tool APIs
├─ packages/shared           Shared product contracts
├─ packages/db               Prisma/PostgreSQL schema boundary
├─ packages/api-client       Typed frontend API client boundary
├─ packages/ui-contracts     Persisted chat card contracts
└─ agent/planbee-agent       SaaA Agent Package consumed by Harness

CrewBeeLab Agent Harness repo
├─ PI-based runtime adapter
├─ Agent package registry
├─ Tool registry and permission guard
├─ Model provider adapters
├─ Memory adapter
├─ Event stream and run trace
└─ Package eval runner
```

Forbidden coupling:

```text
Frontend -> internal Agent Tool API
Agent Harness -> PlanBee database
Agent Harness -> Frontend API
Model output -> direct SQL / direct DB write
Council -> Todo mutation
Unconfirmed Agent action -> write service
```

Allowed call paths:

```text
Frontend -> /api/v1/* -> domain services -> DB
Frontend -> /api/v1/agent/* -> AgentHarnessClient -> Harness -> /internal/agent-tools/v1/* -> domain services
Harness -> /internal/harness-callbacks/v1/* -> persisted run events -> SSE to Frontend
```

## 2. API namespaces

| Namespace | Caller | Auth model | Purpose |
| --- | --- | --- | --- |
| `/api/v1/*` | Web UI | user session/JWT | Product resources, UI-friendly responses |
| `/api/v1/agent/*` | Web UI | user session/JWT | Agent BFF, sessions, messages, ActionPlan confirm/cancel/revise, SSE |
| `/internal/agent-tools/v1/*` | Agent Harness | service token + delegated workspace/user scope | Controlled tools PlanBeeAgent can call |
| `/internal/harness-callbacks/v1/*` | Agent Harness | signed webhook / service token | Run events, tool events, status callbacks |
| `/dev/api/v1/*` | Settings Developer Mode | user + developer flag | Debug traces, package/tool status, redacted prompts |

PRD compatibility aliases (`/api/todos`, `/api/docs`, etc.) may exist during MVP scaffolding, but `/api/v1/*` is the canonical frontend API.

## 3. PlanBee API module map

```text
apps/api/src/
├─ main.ts
├─ modules/
│  ├─ todos/                 Todo CRUD/search/filter/complete/archive
│  ├─ docs/                  Markdown docs, from-chat drafts, Todo links
│  ├─ dedupe/                Non-writing duplicate check API
│  ├─ agent/                 Agent chat BFF, session/message/event boundary
│  ├─ council/               Skill list and advisory chat, no Todo writes
│  ├─ action-plans/          confirm/cancel/revise/get ActionPlans
│  ├─ settings/              priorities/types/Agent behavior boundaries
│  ├─ dev/                   Developer Mode debug APIs
│  └─ harness-callbacks/     Harness run event callbacks
├─ internal-agent-tools/
│  ├─ routes.ts              Tool API routes
│  ├─ auth.ts                service-token middleware
│  └─ tool-context.ts        delegated actor/workspace/run context
├─ domain/
│  └─ action-plan.service.ts deterministic ActionPlan executor
├─ integrations/
│  └─ agent-harness.client.ts stable Harness API client boundary
└─ shared/
   ├─ errors.ts
   ├─ idempotency.ts
   └─ permissions.ts
```

The current scaffold uses Express to keep the MVP lightweight. The architecture remains framework-portable: Fastify or NestJS can replace the HTTP shell without changing domain, contracts, package, or API boundaries.

## 4. Data model ownership

Core entities owned by PlanBee Backend:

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

PlanBeeAgent and Agent Harness can reference these objects only through API/tool contracts. Harness never owns or directly queries product tables.

## 5. Frontend API contract

Frontend APIs are UI/resource oriented:

- `GET/POST/PATCH/DELETE /api/v1/todos`
- `POST /api/v1/todos/:todoId/complete`
- `POST /api/v1/todos/:todoId/archive`
- `GET/POST/PATCH/DELETE /api/v1/docs`
- `POST /api/v1/docs/from-chat/draft`
- `POST /api/v1/docs/from-chat`
- `POST /api/v1/docs/:docId/link-todo`
- `GET/POST /api/v1/agent/sessions`
- `POST /api/v1/agent/sessions/:sessionId/messages`
- `GET /api/v1/agent/sessions/:sessionId/events`
- `GET/POST /api/v1/agent/action-plans/:planId/*`
- `GET/POST /api/v1/council/*`
- `GET/PATCH /api/v1/settings/*`

Frontend APIs may return UI cards, paginated resources, form errors, or retryable user-facing errors. They must not expose service tokens, hidden prompts, provider keys, raw run traces, or internal tool credentials.

## 6. Agent Tool API contract

Agent Tool APIs are capability-oriented and service-to-service only:

- `todos.search`
- `todos.get`
- `settings.get_taxonomy`
- `todos.build_candidate`
- `dedupe.check`
- `dedupe.record_user_feedback` (planned)
- `action_plans.create`
- `action_plans.get` (planned)
- `action_plans.execute_confirmed` (planned; requires confirmation token)
- `docs.draft_from_chat`
- `docs.draft_decision_note`
- `docs.propose_link_todos`

Each tool call should carry:

```text
Authorization: Bearer <service-token>
X-Agent-Id: planbee-agent
X-Agent-Run-Id: run_123
X-Workspace-Id: ws_1
X-Actor-User-Id: user_1
X-Idempotency-Key: run_123:tool_call_456
```

MVP scaffolding may run with auth disabled when `PLANBEE_AGENT_TOOL_TOKEN` is unset, but production must enforce service-token auth and scope checks.

## 7. Agent Harness integration

PlanBee Backend talks to Harness through `AgentHarnessClient`, not through PI directly.

Stable Harness API boundary:

```http
POST /harness/v1/runs
GET  /harness/v1/runs/{runId}
POST /harness/v1/runs/{runId}/resume
POST /harness/v1/runs/{runId}/cancel
GET  /harness/v1/runs/{runId}/events
```

Harness callback boundary:

```http
POST  /internal/harness-callbacks/v1/runs/{runId}/events
PATCH /internal/harness-callbacks/v1/runs/{runId}/status
```

Expected events:

- `run.started`
- `message.delta`
- `message.completed`
- `tool.call.started`
- `tool.call.completed`
- `tool.call.failed`
- `card.created`
- `action_plan.created`
- `dedupe.match_found`
- `doc.draft_created`
- `run.completed`
- `run.failed`

Harness may be PI-based internally, but PlanBee depends only on this stable Harness API.

## 8. PlanBeeAgent SaaA package

`agent/planbee-agent` is a product-level SaaA package, not a narrow `skill.md` file.

```text
PlanBeeAgent = Profile + Prompts + Tool Manifest + Confirmation Policy + UI Card Schema + Memory Scope + Evals
```

Modes:

| Mode | Purpose | Todo write permission |
| --- | --- | --- |
| `todo_manager` | Natural-language Todo management, candidates, dedupe, ActionPlan | only through confirmed ActionPlan |
| `decision_council` | Method-oriented decision assistance | none |
| `doc_summarizer` | Markdown draft generation | draft only; save/link requires confirmation |

The package is stored in the PlanBee repo because prompts, tool contracts, UI cards, policy, and evals are product-specific. Harness loads it by path, Git package, or future registry.

## 9. Confirmation and deterministic execution

ActionPlan state machine:

```text
drafting -> pending_confirmation
pending_confirmation -> cancelled | expired | confirmed
confirmed -> executing -> executed | failed
```

Rules:

1. Agent tools may create only pending ActionPlans.
2. User confirmation happens through frontend API.
3. Confirmed execution is deterministic backend code.
4. Delete, merge, overwrite, and archive carry medium/high risk and require clear UI confirmation; delete/merge/overwrite require second confirmation.
5. Every action must be idempotent.
6. Executed/cancelled/expired plans cannot be executed again.

## 10. Dedupe service

MVP scaffolding may use exact/title matching. Production dedupe should use:

```text
candidate -> normalization -> full-text prefilter -> pgvector similarity -> rule weighting -> optional LLM rerank/reason -> card-ready DuplicateMatch
```

Threshold guidance:

- `>= 0.90`: strong duplicate, must ask user.
- `0.75 - 0.90`: weak duplicate, show warning.
- `0.60 - 0.75`: reference only.
- `< 0.60`: no duplicate.

Dedupe never writes product data by itself.

## 11. Security and audit

Required production controls:

1. User auth for frontend APIs.
2. Service-token or mTLS auth for Agent Tool APIs.
3. Signed Harness callbacks.
4. Workspace and actor scoping on every tool call.
5. Idempotency keys for writes and tool callbacks.
6. Redacted dev traces.
7. Audit logs for ActionPlan creation/confirmation/execution, Todo changes, Docs saves, Dedupe decisions, Settings changes, and tool failures.

Security red lines:

- Do not return service tokens or provider keys to frontend.
- Do not expose full system prompts or hidden policies to ordinary users.
- Do not allow browser calls to Agent Tool APIs.
- Do not let LLM output decide permissions.
- Do not allow cross-workspace read/write.

## 12. OpenAPI and contract management

Target flow:

```text
Zod/TypeBox schema -> TypeScript types -> OpenAPI -> API client -> Agent tool schema -> contract tests
```

Shared packages:

- `packages/shared`: product DTOs/enums/contracts.
- `packages/ui-contracts`: card payload schemas for persisted chat replay.
- `agent/planbee-agent/tools`: tool manifests consumed by Harness.

## 13. Local development

```text
npm run dev:web      # apps/web localhost:3000
npm run dev:api      # apps/api localhost:4000
docker compose up    # postgres + redis
Harness repo         # localhost:5000, loads ../PlanBee/agent/planbee-agent
```

Useful environment:

```text
PLANBEE_API_PORT=4000
DATABASE_URL=postgresql://planbee:planbee@localhost:5432/planbee
HARNESS_BASE_URL=http://localhost:5000
HARNESS_SERVICE_TOKEN=...
PLANBEE_AGENT_TOOL_TOKEN=...
PLANBEE_AGENT_PACKAGE_PATH=./agent/planbee-agent
```

## 14. Test strategy

Minimum test layers:

1. Unit: ActionPlan state machine, executor, permission guard, idempotency, settings validation.
2. Integration: frontend CRUD APIs, Agent Tool auth, Harness callbacks, confirmed execution, unconfirmed write protection.
3. Contract: frontend OpenAPI, Agent tool schemas, card payload schemas, Harness event schemas.
4. Agent evals: extraction, dedupe, confirmation, council-no-write, doc-summary.

## 15. OpenClaw and SaaA boundary

OpenClaw-style systems are useful references for run loop, tool registry, memory, permissions, and traces. PlanBee should not copy user-facing console concepts into the product. Harness is infrastructure; PlanBee ordinary users see Todos, Agent, Council, Docs.

PlanBee's SaaA choice:

```text
OpenClaw-style skill: often a tool/instruction folder
PlanBee SaaA package: product-level Agent capability package
```

CrewBeeLab Agent Harness should provide:

```text
AgentPackageRegistry
ToolRegistry
RunRuntime
ModelProviderAdapter
MemoryAdapter
PermissionGuard
EventStream
RunTrace
PackageEvalRunner
PiRuntimeAdapter
```

PlanBeeAgent is the first business package on that base.

## 16. Acceptance checklist

Architecture is aligned when:

1. PlanBee Web and API remain in this repo.
2. Agent Harness remains a separate reusable repo.
3. PlanBee Backend does not implement the generic Agent runtime.
4. Harness does not access PlanBee DB.
5. Frontend API and Agent Tool API have separate namespaces and auth assumptions.
6. PlanBeeAgent package contains prompts, tools, policies, cards, memory, and evals.
7. Agent writes cannot execute before user confirmation.
8. Council mode cannot produce Todo writes.
9. Harness callbacks and dev APIs are infrastructure boundaries, not ordinary navigation.

## 17. Current scaffold status

Implemented as framework/mock:

- `apps/web` self-contained product UI workspace.
- `apps/api` Express scaffold with product APIs, ActionPlan executor, internal tools, dedupe, docs links.
- `packages/shared` shared DTOs and red lines.
- `packages/db` Prisma schema boundary.
- `agent/planbee-agent` SaaA package skeleton.

Pending production work:

- Persistent repositories and migrations.
- Auth/session/service-token enforcement.
- Signed callbacks.
- Real Harness client integration.
- Real ChatSession/AgentRun persistence.
- pgvector dedupe and embedding workers.
- OpenAPI generation and contract tests.
- Audit log storage.
