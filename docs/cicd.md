# Honeydo CI/CD and Packaging Guide

Honeydo uses two deployment tracks:

1. **Development package**: fast local verification for developers and testers.
2. **Release package**: product release artifact with Docker Compose deployment baseline.

The goal is to keep commands simple while preserving professional release gates.

## 1. Quick command map

| Goal | Command |
| --- | --- |
| Install developer environment | `npm run install:development` |
| Start development deployment | `npm run deploy:development:up` |
| Stop development deployment | `npm run deploy:development:down` |
| Show development logs | `npm run deploy:development:logs` |
| Build development artifact | `npm run package:development` |
| Install release environment | `npm run install:release` |
| Build release artifact | `npm run package:release` |
| Start release deployment | `npm run deploy:release:up` |
| Stop release deployment | `npm run deploy:release:down` |
| Show release logs | `npm run deploy:release:logs` |
| Full local CI gate | `npm run ci:local` |

## 2. Development track

Use this path while building features or running fast product verification.

```bash
npm run install:development
npm run deploy:development:up
```

This starts:

- PostgreSQL/pgvector and Redis through `docker compose`.
- API through `npm run dev:api` on `http://localhost:4000`.
- Web through `npm run dev:web` on `http://localhost:3000`.
- Worker through `npm run dev:worker`.

Stop it with:

```bash
npm run deploy:development:down
```

Create a development package for handoff/testing:

```bash
npm run package:development
```

The artifact is written to:

```text
dist-packages/honeydo-development-<version>.tgz
```

Development package gates:

- Repository discovery.
- Environment doctor.
- Prisma validation.
- TypeScript diagnostics and build.
- API tests.

## 3. Release track

Use this path for product releases.

```bash
npm run install:release
npm run package:release
```

The release package is written to:

```text
dist-packages/honeydo-release-<version>.tgz
```

Release package gates:

- `npm run ci:local`
- Prisma schema validation.
- Build.
- Product guard.
- Agent boundary guard.
- Agent contract tests.
- Helm lint when Helm is available or required.
- Implementation report.

Start the release deployment baseline:

```bash
npm run deploy:release:up
```

This uses `docker-compose.release.yml` and builds:

- `honeydo-web`
- `honeydo-api`
- `honeydo-worker`
- PostgreSQL/pgvector
- Redis

Stop it with:

```bash
npm run deploy:release:down
```

## 4. Environment files

Copy `.env.example` to `.env` for local deployment:

```bash
cp .env.example .env
```

Important variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. |
| `HONEYDO_APP_TOKEN` | Optional product API bearer token. |
| `HONEYDO_AGENT_TOOL_TOKEN` | Internal Agent Tool API service token. |
| `WAGGLE_URL` | Waggle control plane URL. |
| `WAGGLE_TOKEN` | Waggle bearer token. |
| `HONEYDO_WAGGLE_CREATE_RUN` | Enables real remote Waggle run creation. |
| `HONEYDO_WAGGLE_CALLBACK_BASE_URL` | Base URL used for Waggle callbacks into Honeydo. |
| `HONEYDO_WAGGLE_PROVIDER_BASE_URL` | Public/internal base URL for Honeydo's Waggle HTTP Provider Protocol server. |
| `HONEYDO_WAGGLE_PROVIDER_TOKEN` | Bearer token expected by `/waggle-provider/v1/*` in non-local deployments. |
| `HONEYDO_WAGGLE_MODEL_PROVIDER_ID` / `HONEYDO_WAGGLE_MODEL_ID` | Optional Product Mode modelRequest provider/model for remote Waggle runs. |
| `HONEYDO_WAGGLE_MODEL_SECRET_REF` / `HONEYDO_WAGGLE_MODEL_API_KEY_ENV` / `HONEYDO_WAGGLE_MODEL_API_KEY` | Optional run-scoped model credential source; raw API key must stay local/env only and is sent with `persist:false`. |

Do not commit real `.env` files or tokens.

## 5. GitHub Actions

### Pull request / main CI

`.github/workflows/ci.yml` runs:

1. `npm ci`
2. Repository discovery and doctor checks.
3. Prisma validation.
4. Static diagnostics and build.
5. Product guard.
6. Agent boundary guard.
7. Agent contract tests.
8. API tests.
9. Helm lint.
10. Implementation report.
11. Development package artifact upload.

### Release CI

`.github/workflows/release.yml` runs on `v*` tags and manual dispatch:

1. `npm ci`
2. `npm run package:release`
3. Docker image build checks for Web/API/Worker.
4. Release package artifact upload.

## 6. Release checklist

Before tagging a release:

```bash
npm run ci:local
npm run package:release
npm run deploy:release:up
npm run deploy:release:status
npm run deploy:release:down
```

Then tag:

```bash
git tag v0.2.0
git push origin v0.2.0
```

## 7. Current production boundary

The release deployment is intentionally simple:

- Honeydo owns Web/API/Worker and business database access.
- Waggle remains external and is configured through URL/token values.
- Honeydo exposes its product capability surface through `/waggle-provider/v1/*`; Waggle still resolves RunProviderSurface and owns Tool Proxy enforcement.
- `/internal/*` must not be publicly exposed in production ingress.
- Agent writes must still go through ActionPlan confirmation.

For K3s/Helm production deployment, `charts/honeydo` is the chart boundary. The current chart still needs full Kubernetes templates before it can replace Docker Compose as the primary release installer.
