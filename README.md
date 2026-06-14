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
agent/product-integrations/honeydo Honeydo ProductIntegration CAP source
agent/packages/honeydo.* CAP v0.2 AgentPackages
agent/honeydo-agent      Honeydo Agent package card schemas and package-level resources
infra/charts/honeydo     Honeydo Helm chart skeleton
infra                    Caddy/K3s/deployment helpers
docs                     User/operations and development documentation
tests/e2e                Playwright product acceptance tests
```

The Web app is self-contained under `apps/web`; root-level files only orchestrate workspaces and shared tooling. Generated output uses explicit ignored root directories: `build/` for compiled output, `artifacts/` for package archives, `reports/` for CI/test reports, and `runtime/` for local PID/log state.

Important docs:

- `docs/README.md`: documentation home and audience split.
- `docs/user/user-manual.md`: end-user workflow guide.
- `docs/user/operations-manual.md`: Windows local development and Linux server deployment guide.
- `docs/user/cicd.md`: CI/CD, packaging and release command reference.
- `docs/user/deployment.md`: current Docker Compose deployment baseline and future Helm/K3s boundary.
- `docs/development/product-positioning.md`: product boundary source of truth.
- `docs/development/prd.md`: PRD/FRD engineering contract.
- `docs/development/backend-architecture.md`: backend framework baseline, API boundaries and Waggle split.
- `docs/development/agent-integration.md`: external Waggle Harness and PI adapter contract.
- `docs/development/security-permissions.md`: Agent capability, confirmation and internal route guard rules.

## Run locally

**Prerequisites:** Node.js, npm and Docker Desktop / Docker Engine. See `docs/user/operations-manual.md` for Windows local development and Linux server deployment.

Honeydo API runtime uses Prisma/PostgreSQL only. For local development, start PostgreSQL via Docker Compose and use the current Honeydo database defaults:

```bash
docker compose up -d postgres
DATABASE_URL=postgresql://honeydo:honeydo@localhost:15432/honeydo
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
