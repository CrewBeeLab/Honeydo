# Honeydo Web

Honeydo Web is the product-facing React/Vite workspace application for the four-entry ordinary product surface:

- Todos
- Agent
- Council
- Docs
- Settings as a weak entry

This package owns its own `src/`, `public/`, `index.html`, `vite.config.ts`, and `tsconfig.json`. It must not import from a root-level web `src`; shared cross-app contracts belong in `packages/*`.
