# Honeydo Engineering Quality Contract

Version: v0.1 architecture quality baseline  
Scope: Honeydo repository engineering structure, naming, module boundaries and equivalent refactoring rules.

This document is an engineering contract. It records the architecture principles and small-step practices that should guide Honeydo framework changes. It does not redefine product behavior; product scope remains governed by `docs/development/product-positioning.md` and `docs/development/prd.md`.

Concept naming and responsibility classification are governed by `docs/development/conceptual-framework.md`. Treat names as boundary tools: useful when they prevent ownership confusion, harmful when they reify temporary UI states into product modules.

## 1. Non-negotiable refactoring rule

Framework cleanup must be **behavior-preserving by default**.

Equivalent refactoring may:

- move code to a clearer responsibility boundary;
- rename internal files or functions to reflect their true domain role;
- extract stable, repeated mechanics such as ID generation, timestamp generation or error body construction;
- split route adapters from state/domain logic;
- add tests that lock existing behavior.

Equivalent refactoring must not:

- change HTTP routes, status codes, error `code` / `message`, response shape or request shape;
- change Agent confirmation semantics;
- add new business features;
- add dependencies solely for structure;
- introduce speculative plugin, framework or adapter layers before there is a real second implementation;
- hide unverified behavior changes behind naming or file movement.

If a cleanup requires behavior change, document it as a follow-up design decision instead of bundling it into a refactor.

## 2. Architecture principles applied in this repository

### 2.1 High cohesion

Each file should have one stable reason to change.

Current API-side boundary examples:

| Responsibility | Preferred location |
| --- | --- |
| HTTP route adaptation | `apps/api/src/modules/*/routes.ts` |
| ActionPlan state transition | `apps/api/src/domain/action-plan.service.ts` |
| Confirmed Agent action execution | `apps/api/src/domain/action-plan-executor.ts` |
| Settings scaffold state and rules | `apps/api/src/modules/settings/settings-state.ts` |
| Internal Agent Tool request guarding | `apps/api/src/internal-agent-tools/tool-request-guard.ts` |
| HoneydoAgent tool capabilities | `apps/api/src/internal-agent-tools/honeydo-agent-tools.ts` |
| Product store contract | `apps/api/src/product-store/product-store.ts` |
| In-memory unit-test fixture store | `apps/api/src/product-store/in-memory-product-store.ts` |

Route files may parse request bodies and choose status codes, but should avoid owning durable domain rules when a named domain/state module exists.

### 2.2 Low coupling and minimum knowledge

Modules should depend on the smallest stable contract they need.

Rules:

1. Modules that only need store shape import `HoneydoProductStore` from `product-store/product-store`, not from the in-memory test fixture.
2. Route modules do not need to know Agent Tool auth, context and idempotency internals; they call the request guard.
3. Agent Tool code calls Honeydo domain/store contracts only through backend-owned APIs and in-process scaffold contracts. It must not assume database or Harness internals.
4. Shared mechanics such as `apiError`, `createTodoId`, `createDocId`, `createPlanId`, `createActionId`, `createTimestampedId` and `nowIso` are stable utilities; they must not import route or domain modules.
5. Lower-level shared modules must not depend on Fastify, route modules or product feature modules.

### 2.3 Single responsibility over artificial layering

Prefer one clear module over a stack of abstract layers. Add a new layer only when it removes real coupling or clarifies a real responsibility.

Good examples:

- extracting `action-plan-executor.ts` because ActionPlan state transition and action execution change for different reasons;
- extracting `settings-state.ts` because Settings route adaptation and scaffold state mutation change for different reasons;
- extracting `product-store.ts` because the store contract is consumed by many modules while runtime storage is backed by Prisma/PostgreSQL.

Avoid:

- creating generic `manager`, `helper`, `common` or `processor` modules without a domain name;
- introducing repository/service/interface hierarchies before persistence is actually implemented;
- splitting one 20-line cohesive module into several files just to look layered.

### 2.4 Open/closed at the right seam

Keep stable seams open for extension while keeping behavior locked:

- New confirmed Agent action types should extend `action-plan-executor.ts`, not rewrite ActionPlan confirmation routes.
- New internal Agent tools should extend `honeydo-agent-tools.ts` and `tool-names.ts`, while preserving `tool-request-guard.ts` as the single guard boundary.
- Future persistent storage should implement `HoneydoProductStore` / repository contracts without requiring route modules to import the concrete storage implementation.
- Future API error metadata may extend `apiError`, but default route errors must keep the existing `{ error: { code, message } }` shape.

Do not use OCP as justification for speculative abstractions. Extension seams must be grounded in current code pressure.

## 3. Naming contract

Names should describe domain responsibility, not implementation vagueness.

Classification comes first: decide whether the term is a user surface, persisted domain object, ephemeral review state, safety gate, capability boundary, runtime boundary, or developer surface before adding a file, route, card or DTO name.

Preferred patterns:

- `action-plan-executor`: executes confirmed ActionPlan actions.
- `settings-state`: owns Settings scaffold state and update rules.
- `product-store`: declares the product store contract.
- `in-memory-product-store`: constructs the unit-test fixture store only; runtime and preview storage use Prisma/PostgreSQL.
- `honeydo-agent-tools`: implements HoneydoAgent tool capabilities.
- `tool-request-guard`: authorizes and guards internal Agent Tool requests.
- `ids` and `time`: tiny shared modules for stable ID/time mechanics.

Avoid new files named `utils`, `helpers`, `common`, `processor`, `manager` or `data` unless the name is demonstrably the most accurate domain term.

Avoid promoting intermediate Agent states into product nouns. `TodoCandidate`, `DuplicateMatch`, confirmation cards and execution-result cards are review artifacts inside the Agent flow; they are not standalone ordinary pages or ownership roots.

## 4. API contract preservation

API cleanup must preserve public and internal protocol semantics.

Rules:

1. Route paths and prefixes remain canonical as documented in `docs/development/api-contracts.md`.
2. Replacing hand-written errors with `apiError()` must preserve status code, `error.code` and `error.message`.
3. `apiError(code, message)` must produce only `{ error: { code, message } }` by default.
4. `details` and `retryable` are opt-in fields; they must not appear in existing errors unless a caller explicitly supplies them.
5. ID helpers must preserve existing prefixes and generation mechanisms:
   - `todo_`, `doc_`, `plan_`, `action_` use `randomUUID()`;
   - timestamped scaffold IDs such as `session_`, `council_`, `candidate_`, `type_` use `Date.now()`.
6. `nowIso()` must remain `new Date().toISOString()` unless a deliberate clock abstraction is introduced with tests.

## 5. Testing and verification contract

Every equivalent refactor should either reuse existing tests or add behavior-locking tests.

Minimum checks for framework changes:

```text
npm run test
npm run lint
npm run build
```

If a check cannot pass because of environment state, record the exact reason and supporting evidence. For example, if API build fails because local `node_modules` lacks `fastify`, record `npm ls fastify` output and do not claim full build success.

Behavior-locking tests should focus on stable semantics, not implementation details:

- pending ActionPlans do not write Todos;
- confirmed ActionPlans execute deterministic actions;
- Settings confirmation and dedupe safety invariants hold;
- default API errors keep the existing body shape.

## 6. Practical refactoring checklist

Before merging a structural cleanup, verify:

- the change has a clear responsibility reason;
- no public API path, status code or response shape changed;
- no Agent confirmation boundary weakened;
- no route depends on temporary implementation details when a contract exists;
- no shared utility imports app/route/domain modules;
- naming is domain-specific and searchable;
- tests covering the changed seam pass;
- diagnostics/build status is recorded honestly;
- existing untracked local files are not swept into the change accidentally.

## 7. Known non-goals

Do not use this contract to justify:

- migrating the current scaffold to a different framework;
- replacing Fastify, Vite, React or Prisma targets;
- turning the app into microservices;
- introducing a generic plugin system;
- merging Web local UI types with backend DTOs before their shapes are intentionally aligned;
- moving Waggle / PI runtime code into this repository.

Honeydo should remain simple, explicit and product-boundary driven: easy to read, easy to change, easy to test and easy to delete when a scaffold becomes real infrastructure.
