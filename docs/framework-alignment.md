# Framework Alignment Rules

This document translates the product positioning into repository and runtime constraints.

## Repository ownership

Conceptual source of truth: [`docs/conceptual-framework.md`](./conceptual-framework.md). Repository boundaries should follow its taxonomy: user surface, domain object, ephemeral product state, safety gate, capability boundary, runtime boundary, and developer surface.

```text
apps/web                 Ordinary user product UI: Todos / Agent / Council / Docs / Settings
apps/api                 Fastify product backend, BFF, ActionPlan executor, internal Agent Tool API
apps/worker              PlanBee-owned async jobs; no Harness runtime logic
packages/shared          Product contracts shared across apps
packages/db              Database schema boundary owned by PlanBee backend
packages/api-client      Frontend API client boundary
packages/ui-contracts    Persisted chat card payload contracts
packages/policy-contracts Capability and policy contracts shared by PlanBee-side code
agent/product-integrations/planbee ProductIntegration for external BeeLoop runtime
agent/packages/planbee.* CAP v0.2 AgentPackages for external BeeLoop runtime
charts/planbee           PlanBee Helm chart skeleton; references external BeeLoop only
infra                    PlanBee Caddy/K3s helpers
docs                     Product and architecture source of truth
```

## Web framework rules

1. `apps/web` is self-contained and must own its own `src`, `public`, `index.html`, `vite.config.ts`, and `tsconfig.json`.
2. Root-level Web source is forbidden. Reusable logic must move to `packages/*`, not to a new root `src`.
3. Main navigation must be sourced from a product-shell constant and stay within Todos / Agent / Council / Docs, with Settings as a weak entry.
4. Ordinary routes must not expose Dashboard, Candidates, Reviews, Harness, Packages, Tools, Run Trace, or Ideas.
5. Developer-only surfaces must be gated through Settings Developer Mode before being exposed.

## Backend framework rules

1. `apps/api` uses Fastify v5 and owns product data and deterministic writes.
2. Agent Harness must not access the PlanBee database directly.
3. Frontend API and internal Agent Tool API must remain separate namespaces.
4. Internal Agent tools may read/search/build drafts/create pending ActionPlans, but must not bypass confirmation.
5. The ActionPlan executor is the only write path for confirmed Agent actions.
6. Council endpoints must not return Todo write ActionPlans.
7. `/api/v1/*` is canonical; legacy `/api/*` aliases must not be reintroduced.
8. Agent and Council message creation must remain session-scoped: `/api/v1/agent/sessions/:sessionId/messages` and `/api/v1/council/sessions/:sessionId/messages`.
9. Settings APIs may expose Agent behavior and Council skill enablement to the frontend, but Agent tools may only read taxonomy and must not mutate settings.
10. `apps/worker` may run PlanBee async jobs, but must not host BeeLoop run-loop or PI runtime code.

## Agent package rules

1. `agent/product-integrations/planbee` defines the PlanBee ProductIntegration and Product Tool Provider boundary.
2. `agent/packages/planbee.todo-manager` can propose Todo actions only through pending ActionPlans.
3. `agent/packages/planbee.decision-council` is read/advisory-only for Todo data.
4. `agent/packages/planbee.docs-assistant` drafts Markdown; saving or linking documents requires user confirmation.
5. `agent/packages/planbee.chat-assistant` is low-risk read/draft chat assistance and does not propose writes.
6. Tool manifests must map to `apps/api` internal Agent Tool API contracts.
7. Tool manifests and permissions must not expose `action_plans.execute_confirmed`; final execution is backend-only.

## Documentation rules

1. `docs/product-positioning.md` is the product boundary source of truth.
2. `docs/conceptual-framework.md` defines concept taxonomy, subject responsibilities and naming doctrine.
3. `docs/prd.md` is the PRD/FRD engineering contract.
4. `docs/prd-traceability.md` maps requirements to current framework owners.
5. `docs/backend-architecture.md` explains the backend/Harness split.
6. `docs/framework-alignment.md` explains engineering constraints derived from product positioning.
7. `docs/engineering-quality.md` defines architecture quality, naming and equivalent-refactoring rules.
8. `docs/agent-integration.md` explains the external BeeLoop / PI adapter contract.
9. `docs/security-permissions.md` explains capability, confirmation, sandbox and internal route rules.
10. `docs/deployment.md` explains the K3s/Helm/Caddy deployment baseline.
11. New modules should update docs in the same change when they modify product or architecture boundaries.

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
