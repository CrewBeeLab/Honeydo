# PRD Traceability Matrix

This matrix maps PRD P0/P1 requirements to current framework owners. The executable MVP release-candidate gate lives in [`docs/development/mvp-acceptance-matrix.md`](./mvp-acceptance-matrix.md).

| PRD area | Requirement summary | Framework owner | Status |
| --- | --- | --- | --- |
| IA | `/` defaults to `/todos` | `apps/web/src/App.tsx` | framework |
| IA | Ordinary nav: Todos / Agent / Council / Docs; Settings as weak entry | `apps/web/src/config/product-shell.ts`, `Sidebar.tsx` | framework |
| IA | No Dashboard/Candidates/Reviews/Harness/Packages/Ideas ordinary routes | `product-shell.ts`, `App.tsx` | framework |
| Todos | CRUD/search/filter/archive | `apps/api/src/modules/todos` | framework/mock |
| Todos | Priority/type workbench UI | `apps/web/src/pages/Todos.tsx`, Todo components | framework/mock |
| Todos | Todo linked docs | `apps/api/src/modules/docs`, shared `linkedDocIds` | framework |
| Agent | Chat messages and sessions | `apps/api/src/modules/agent` | framework/mock |
| Agent | Canonical session-scoped message API | `POST /api/v1/agent/sessions/:sessionId/messages` | framework |
| Agent | Understanding/candidate/duplicate/confirmation/result cards | `packages/ui-contracts`, `agent/honeydo-agent/cards`, Web Agent components | framework/mock |
| Agent | Writes require confirmation | `apps/api/src/modules/action-plans`, `domain/action-plan.service.ts` | framework/tested |
| Agent | Dedupe before write | `apps/api/src/modules/dedupe`, internal tool manifests, Agent prompt/policy | framework/mock |
| Agent | Delete/merge/overwrite high risk | Agent confirmation policy | framework |
| Council | Skill list and single Skill chat | `apps/api/src/modules/council`, Web Council components | framework/mock |
| Council | Canonical session-scoped Council message API | `POST /api/v1/council/sessions/:sessionId/messages` | framework |
| Council | Disclaimer / not real people | `AdvisorSkill.disclaimer`, Agent prompt | framework |
| Council | No direct Todo writes | Council route boundary and policy | framework |
| Docs | Markdown document CRUD | `apps/api/src/modules/docs`, Web Docs components | framework/mock |
| Docs | From Agent/Council chat | `POST /api/v1/docs/from-chat`, draft endpoint | framework/mock |
| Docs | Link/unlink Todo | `POST /docs/:docId/link-todo`, `DELETE /docs/:docId/link-todo/:todoId` | framework |
| Settings | Priorities/types, Agent behavior, Council skill enablement | `apps/api/src/modules/settings` | framework/mock |
| Settings | Agent confirmation rules not disableable | `docs/development/prd.md`, Agent policies, shared red lines | framework |
| Developer Mode | Hidden from ordinary nav | Settings copy and product-shell forbidden routes | framework |

## Remaining product implementation work

The current framework now includes browser-level MVP smoke coverage through Playwright. Production work still needs real Waggle/LLM ChatSession orchestration, real dedupe embeddings/rerank, deeper failure-mode E2E, SSE streaming, Harness integration, audit logs, and external-release auth hardening.
