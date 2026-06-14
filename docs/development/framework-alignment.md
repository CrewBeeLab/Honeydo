# Framework Alignment Rules

This document translates the product positioning into repository and runtime constraints.

## Repository ownership

Conceptual source of truth: [`docs/development/conceptual-framework.md`](./conceptual-framework.md). Repository boundaries should follow its taxonomy: user surface, domain object, ephemeral product state, safety gate, capability boundary, runtime boundary, and developer surface.

```text
apps/web                 Ordinary user product UI: Todos / Agent / Council / Docs / Settings
apps/api                 Fastify product backend, BFF, ActionPlan executor, internal Agent Tool API
apps/worker              Honeydo-owned async jobs; no Harness runtime logic
packages/shared          Product contracts shared across apps
packages/db              Database schema boundary owned by Honeydo backend
packages/api-client      Frontend API client boundary
packages/ui-contracts    Persisted chat card payload contracts
packages/policy-contracts Capability and policy contracts shared by Honeydo-side code
agent/product-integrations/honeydo ProductIntegration for external Waggle runtime
agent/packages/honeydo.* CAP v0.2 AgentPackages for external Waggle runtime
infra/charts/honeydo     Honeydo Helm chart skeleton; references external Waggle only
infra                    Honeydo Caddy/K3s/deployment helpers
docs                     User/operations and development documentation
tests/e2e                Product acceptance tests
```

## Web framework rules

1. `apps/web` is self-contained and must own its own `src`, `public`, `index.html`, `vite.config.ts`, and `tsconfig.json`.
2. Root-level Web source is forbidden. Reusable logic must move to `packages/*`, not to a new root `src`.
3. Main navigation must be sourced from a product-shell constant and stay within Todos / Agent / Council / Docs, with Settings as a weak entry.
4. Ordinary routes must not expose Dashboard, Candidates, Reviews, Harness, Packages, Tools, Run Trace, or Ideas.
5. Developer-only surfaces must be gated through Settings Developer Mode before being exposed.

## Backend framework rules

1. `apps/api` uses Fastify v5 and owns product data and deterministic writes.
2. Agent Harness must not access the Honeydo database directly.
3. Frontend API and internal Agent Tool API must remain separate namespaces.
4. Internal Agent tools may read/search/build drafts/create pending ActionPlans, but must not bypass confirmation.
5. The ActionPlan executor is the only write path for confirmed Agent actions.
6. Council endpoints must not return Todo write ActionPlans.
7. `/api/v1/*` is canonical; unversioned `/api/*` aliases must not be introduced.
8. Agent and Council message creation must remain session-scoped: `/api/v1/agent/sessions/:sessionId/messages` and `/api/v1/council/sessions/:sessionId/messages`.
9. Settings APIs may expose Agent behavior and Council skill enablement to the frontend, but Agent tools may only read taxonomy and must not mutate settings.
10. `apps/worker` may run Honeydo async jobs, but must not host Waggle run-loop or PI runtime code.

## Agent package rules

1. `agent/product-integrations/honeydo` defines the Honeydo ProductIntegration and Product Tool Provider boundary.
2. `agent/packages/honeydo.todo-manager` can propose Todo actions only through pending ActionPlans.
3. `agent/packages/honeydo.decision-council` is read/advisory-only for Todo data.
4. `agent/packages/honeydo.docs-assistant` drafts Markdown; saving or linking documents requires user confirmation.
5. `agent/packages/honeydo.chat-assistant` is low-risk read/draft chat assistance and does not propose writes.
6. Tool manifests must map to `apps/api` internal Agent Tool API contracts.
7. Tool manifests and permissions must not expose `action_plans.execute_confirmed`; final execution is backend-only.

## Documentation rules

1. `docs/README.md` is the documentation entry point.
2. `docs/user/*` contains user, operations, deployment and packaging documentation.
3. `docs/development/product-positioning.md` is the product boundary source of truth.
4. `docs/development/conceptual-framework.md` defines concept taxonomy, subject responsibilities and naming doctrine.
5. `docs/development/prd.md` is the PRD/FRD engineering contract.
6. `docs/development/prd-traceability.md` maps requirements to current framework owners.
7. `docs/development/backend-architecture.md` explains the backend/Harness split.
8. `docs/development/framework-alignment.md` explains engineering constraints derived from product positioning.
9. `docs/development/engineering-quality.md` defines architecture quality, naming and equivalent-refactoring rules.
10. `docs/development/agent-integration.md` explains the external Waggle / PI adapter contract.
11. `docs/development/security-permissions.md` explains capability, confirmation, sandbox and internal route rules.
12. New modules should update docs in the same change when they modify product or architecture boundaries.

## Product acceptance checklist for framework changes

Before merging framework changes, verify:

- `/` redirects to `/todos`.
- Sidebar ordinary nav contains exactly Todos, Agent, Council, Docs.
- Settings is visually separated as a weak entry.
- No ordinary route exposes Dashboard, Candidates, Reviews, Harness, Packages, Tools, Run Trace, or Ideas.
- Agent write paths use pending ActionPlans before execution.
- Council code paths do not call Todo mutation APIs.
- Shared contracts live in `packages/*` and app-specific UI remains under `apps/web`.
- Equivalent refactors preserve route paths, status codes, error body shape and Agent confirmation semantics.
- New shared helpers remain dependency-light and do not import route, app or domain modules.
