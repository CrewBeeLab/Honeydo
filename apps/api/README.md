# Honeydo API

`apps/api` is the Fastify-based Honeydo product backend. It owns product data, domain rules, frontend APIs, internal Agent Tool APIs, and deterministic ActionPlan execution.

## Product responsibilities

- Preserve the Todo / Docs / Chat / ActionPlan data model.
- Keep frontend API and Agent Tool API separate.
- Ensure Agent writes cannot bypass user confirmation.
- Ensure Council remains advisory and document-oriented.
- Keep Harness concepts out of ordinary user product routes.

## Current module map

```text
src/app.ts                  Fastify app assembly and route mounting
src/main.ts                 Runtime process entry; preserves buildApp export compatibility
src/modules/todos           Todo CRUD and action workbench API
src/modules/docs            Markdown docs and chat-to-doc drafts
src/modules/dedupe          Non-writing duplicate check API
src/modules/agent           Agent chat BFF routes and message-to-ActionPlan workflow
src/modules/action-plans    User confirmation and deterministic execution
src/modules/council         Decision Skill chat, no Todo writes
src/modules/settings        Priority/type/Agent behavior boundaries
src/internal-agent-tools    Service-to-service Agent tool API; no confirmed write executor
src/domain                  Domain rules, executors and stable local contracts
src/product-store           Product store contract, Prisma runtime adapter, and unit-test fixture store
```

See `docs/development/product-positioning.md` and `docs/development/framework-alignment.md` before changing module boundaries.
