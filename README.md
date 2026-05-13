# PlanBee

PlanBee is an Agent-native Todo Workbench: Todos + Agent + Council + Docs, with Settings as a weak entry.

## Repository layout

```text
apps/web                 React/Vite product UI boundary
apps/api                 PlanBee backend API and internal Agent Tool API
packages/shared          Shared domain types and DTOs
packages/db              Prisma/PostgreSQL schema boundary
packages/api-client      Typed API client boundary
packages/ui-contracts    Agent chat card contract boundary
agent/planbee-agent      PlanBeeAgent SaaA package manifest/prompts/policies/cards/evals
docs                     Architecture notes
```

The current UI implementation still lives in root `src/` while `apps/web` marks the workspace boundary for future extraction.

## Run locally

**Prerequisites:** Node.js

```bash
npm install
npm run dev:web
npm run dev:api
```

## Checks

```bash
npm run lint
npm run test
npm run build
```
