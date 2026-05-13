# PlanBee Backend Architecture

This repository now uses the product architecture boundary from the positioning, PRD, and backend framework documents:

- `apps/web`: self-contained product UI workspace for Todos / Agent / Council / Docs / Settings.
- `apps/api`: PlanBee product backend, BFF, frontend API, ActionPlan executor, and internal Agent Tool API.
- `packages/shared`: shared DTOs and domain types.
- `packages/db`: Prisma/PostgreSQL schema boundary.
- `packages/api-client`: typed frontend API client boundary.
- `packages/ui-contracts`: Agent chat card payload contract boundary.
- `agent/planbee-agent`: SaaA Agent Package consumed by an external CrewBeeLab Agent Harness.

PlanBee API owns product data and deterministic writes. Agent Harness must call internal tool APIs and cannot access the database directly. Web-only source must stay under `apps/web/src`; reusable contracts should be promoted to `packages/*` instead of importing from repository-root source folders.
