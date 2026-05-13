# PlanBee Backend Architecture

PlanBee is an Agent-native Todo and decision-assistance workbench. The backend architecture exists to protect the product loop:

```text
Scattered input -> Agent understanding -> candidates/dedupe/risk -> user confirmation -> deterministic write -> Todos/Docs traceability
```

This repository uses the product architecture boundary from the positioning, PRD, and backend framework documents:

- `apps/web`: self-contained product UI workspace for Todos / Agent / Council / Docs / Settings.
- `apps/api`: PlanBee product backend, BFF, frontend API, ActionPlan executor, and internal Agent Tool API.
- `packages/shared`: shared DTOs and domain types.
- `packages/db`: Prisma/PostgreSQL schema boundary.
- `packages/api-client`: typed frontend API client boundary.
- `packages/ui-contracts`: Agent chat card payload contract boundary.
- `agent/planbee-agent`: SaaA Agent Package consumed by an external CrewBeeLab Agent Harness.

PlanBee API owns product data and deterministic writes. Agent Harness must call internal tool APIs and cannot access the database directly. Web-only source must stay under `apps/web/src`; reusable contracts should be promoted to `packages/*` instead of importing from repository-root source folders.

## Product constraints enforced by architecture

1. `apps/api` owns Todo, Doc, ChatSession, ActionPlan, Settings, and audit-oriented domain rules.
2. Frontend API (`/api/v1/*`) and internal Agent Tool API (`/internal/agent-tools/v1/*`) are separate boundaries.
3. Agent tools may search, check dedupe, draft documents, and create pending ActionPlans; they must not bypass confirmation.
4. Confirmed ActionPlans are executed by deterministic backend code, not by model output.
5. Council is advisory and document-oriented; it does not directly mutate Todo data.
6. Harness, tool registry, run trace, and prompts are developer infrastructure, not ordinary product navigation.

## Required user-facing modules

- `Todos`: default route and manual action workbench.
- `Agent`: chat-first Todo management with understanding/candidate/duplicate/confirmation/result cards.
- `Council`: single-Skill decision assistance and Decision Note drafting.
- `Docs`: Markdown action context and Todo-linked notes.
- `Settings`: weak entry for product configuration and gated Developer Mode.
