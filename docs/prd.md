# PlanBee PRD / FRD Baseline

Version: v0.4 PRD baseline

This repository uses the PRD as an engineering contract for the MVP framework. The goal is not to implement every behavior in the first scaffold, but every module, route family, data contract, and red line must have a clear owner and no framework decision may contradict the PRD.

## MVP product scope

```text
Todos + Agent + Council + Docs
```

`Settings` is a weak entry for configuration and gated Developer Mode.

## Current non-goals

- No Dashboard default page.
- No standalone Candidates or Reviews pages.
- No standalone Ideas primary navigation.
- No Kanban / Gantt / Calendar project-management surface.
- No ordinary-user Harness / Packages / Tool Registry navigation.
- No Council-driven Todo mutations.

## Core domain objects

| Object | Owner | Framework location |
| --- | --- | --- |
| TodoItem | PlanBee API | `packages/shared`, `apps/api/src/modules/todos`, `packages/db` |
| TodoCandidate | Agent flow / cards | `packages/shared`, `packages/ui-contracts`, `agent/planbee-agent/cards` |
| DuplicateMatch | Dedupe service | `packages/shared`, `apps/api/src/modules/dedupe`, internal Agent Tool API |
| AgentActionPlan | Confirmation executor | `packages/shared`, `apps/api/src/modules/action-plans`, `apps/api/src/domain` |
| ChatSession / ChatMessage | Agent and Council chat | `packages/shared`, Agent/Council API boundaries |
| MarkdownDocument | Docs | `packages/shared`, `apps/api/src/modules/docs`, `packages/db` |
| AdvisorSkill | Council | `packages/shared`, `apps/api/src/modules/council` |

## API route families

The backend exposes versioned routes for implementation stability and compatibility aliases for the PRD examples:

| PRD family | Versioned route | Compatibility alias | Purpose |
| --- | --- | --- | --- |
| Todo API | `/api/v1/todos` | `/api/todos` | Todo CRUD/search/filter/archive |
| Agent Chat API | `/api/v1/agent` | `/api/agent` | Agent sessions/messages/events |
| ActionPlan API | `/api/v1/agent/action-plans` | `/api/agent/action-plans` | confirm/cancel/revise ActionPlans |
| Dedupe API | `/api/v1/dedupe/check` | `/api/dedupe/check` | candidate duplicate checks |
| Council API | `/api/v1/council` | `/api/council` | Skill list and advisory chat |
| Docs API | `/api/v1/docs` | `/api/docs` | Markdown docs, from-chat, link Todo |
| Settings API | `/api/v1/settings` | `/api/settings` | priorities/types/Agent settings |

Internal Agent tools remain separate under `/internal/agent-tools/v1/*`.

## PRD red lines implemented at framework level

1. `/` redirects to `/todos`.
2. Ordinary Sidebar navigation is Todos / Agent / Council / Docs; Settings is separated as a weak entry.
3. Agent write operations create pending ActionPlans before deterministic execution.
4. ActionPlan confirmation is a separate endpoint and validates status before execution.
5. Dedupe has a dedicated non-writing API and internal Agent tool.
6. Council routes return advisory messages only and do not call Todo mutation services.
7. Docs can be generated from chat and linked to Todos without deleting Todo data.
8. Type deletion checks existing Todo usage.

## Implementation status labels

- `framework`: route/type/module exists with PRD-compatible boundary.
- `mock`: in-memory or static behavior used for MVP scaffolding.
- `pending`: requires product-grade persistence, UI completion, model/Harness integration, or evals.

See `docs/prd-traceability.md` for module-level mapping.
