# Honeydo

Honeydo is an Agent-native Todo and decision-assistance workbench. It turns scattered input into confirmable, deduplicated, traceable action items and preserves important conversations as Markdown documents.

The product promise is: **把事情变成要做、能做、会完成的事。**

## Product boundary

The ordinary user surface is intentionally limited:

```text
Todos -> Agent -> Council -> Docs
```

`Settings` is a weak entry. Dashboard, Candidates, Reviews, Harness, Packages, Tool Registry, Run Trace, and Ideas are not ordinary-user primary navigation items.

Key red lines:

- Agent writes require an ActionPlan and explicit user confirmation.
- New Todo creation requires dedupe before final write.
- Council may advise and draft Markdown, but must not directly modify Todos.
- Candidate/review/confirmation states are Agent chat cards, not standalone ordinary pages.
- Harness internals belong behind Settings Developer Mode.

## Repository layout

```text
apps/web                 React/Vite product UI workspace
apps/api                 Fastify backend API and internal Agent Tool API
apps/worker              Async Honeydo worker boundary
packages/shared          Shared domain types and DTOs
packages/db              Prisma/PostgreSQL schema boundary
packages/api-client      Typed API client boundary
packages/ui-contracts    Agent chat card contract boundary
packages/policy-contracts Capability/policy contract boundary
agent/product-integrations/planbee Honeydo ProductIntegration CAP source (legacy `planbee` protocol id)
agent/packages/planbee.* CAP v0.2 AgentPackages (legacy `planbee.*` ids)
agent/planbee-agent      Legacy Agent package migration reference and card schemas
charts/planbee           Honeydo Helm chart skeleton (legacy chart path)
infra                    Caddy/K3s deployment helpers
docs                     Architecture notes
```

The Web app is self-contained under `apps/web`; root-level files only orchestrate workspaces and shared tooling.

Important docs:

- `docs/product-positioning.md`: product boundary source of truth.
- `docs/conceptual-framework.md`: concept taxonomy, subject responsibilities, and naming doctrine.
- `docs/prd.md`: PRD/FRD engineering contract.
- `docs/prd-traceability.md`: requirement-to-framework mapping.
- `docs/framework-alignment.md`: engineering rules derived from positioning.
- `docs/engineering-quality.md`: architecture quality and equivalent-refactoring contract.
- `docs/backend-framework-v0.3.md`: canonical V0.3 backend framework, technical stack, and implementation sequence.
- `docs/backend-architecture.md`: v0.3 backend framework baseline, API boundaries, Waggle split, and deployment target.
- `docs/api-contracts.md`: frontend API, Agent Tool API, callback, and dev API boundaries.
- `docs/agent-integration.md`: external Waggle Harness and PI adapter contract.
- `docs/security-permissions.md`: Agent capability, confirmation, and internal route guard rules.
- `docs/deployment.md`: K3s/Helm/Caddy private deployment baseline.

## Run locally

**Prerequisites:** Node.js 24 LTS and PostgreSQL with pgvector for the default API runtime.

Honeydo API runtime uses Prisma/PostgreSQL only. For local development, start PostgreSQL via Docker Compose and use the current compatibility database defaults:

```bash
docker compose up -d postgres
DATABASE_URL=postgresql://planbee:planbee@localhost:15432/planbee
npm run prisma:migrate:deploy
npm run prisma:generate
```

```bash
npm install
npm run dev:api
npm run dev:web
npm run dev:worker
```

`npm run preview:up` also starts Docker Compose and runs Prisma migrations before launching the API/Web/Worker preview stack.

## Checks

```bash
npm run lint
npm run test
npm run build
npm run prisma:validate
```
