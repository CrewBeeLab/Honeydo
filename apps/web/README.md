# PlanBee Web

PlanBee Web is the product-facing React/Vite application for the four-entry MVP surface:

- Todos
- Agent
- Council
- Docs
- Settings as a weak entry

The current implementation still lives in the repository root `src/` so existing Vite aliases and visual work remain stable. This `apps/web` folder is the forward-compatible workspace boundary for future extraction; root scripts already expose `dev:web` and `build:web`.
