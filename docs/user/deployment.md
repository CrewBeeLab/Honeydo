# Honeydo Deployment Baseline

Honeydo's current runnable deployment baseline is **Docker Compose**.

For the current single-user Agent Todo Web application:

- Use development deployment for local feature work and fast verification.
- Use release deployment for Linux server installation and manual operations.
- Keep Helm/K3s as a future production boundary; the current chart is a skeleton and is not the primary installer.

For a step-by-step operations guide, see [Operations Manual](./operations-manual.md). For package and CI commands, see [CI/CD and Packaging Guide](./cicd.md).

## 1. Honeydo-owned workloads

The release Docker Compose stack owns these Honeydo-side workloads:

- `web`: React/Vite build served by nginx on port `3000` by default.
- `api`: Fastify API and internal Agent Tool / Provider Protocol routes on port `4000` by default.
- `worker`: Honeydo async worker boundary.
- `postgres`: PostgreSQL/pgvector data store.
- `redis`: queue/cache dependency.

Waggle remains external. Honeydo references Waggle through URL/token/provider configuration and must not contain Waggle Core source code.

## 2. Runtime topology

```text
Browser
  -> Honeydo Web
  -> /api/v1/*                  -> honeydo-api
  -> /waggle-provider/v1/*      -> honeydo-api provider surface, token-protected outside local dev

Trusted service-to-service path only
  -> /internal/agent-tools/v1/*
  -> /internal/waggle-callbacks/v1/*

honeydo-api / honeydo-worker
  -> PostgreSQL
  -> Redis
  -> external Waggle, when configured
```

`/internal/*` must not be reachable from public ingress.

## 3. Development deployment

Development deployment uses source processes for Honeydo and Docker Compose for dependencies:

```bash
npm run install:development
npm run deploy:development:config
npm run deploy:development:up
```

It starts:

- PostgreSQL/pgvector through `docker compose`.
- Redis through `docker compose`.
- API through `npm run dev:api`.
- Web through `npm run dev:web`.
- Worker through `npm run dev:worker`.

Stop it with:

```bash
npm run deploy:development:down
```

## 4. Release deployment

Release deployment uses `docker-compose.release.yml`:

```bash
npm run install:release
npm run build:release-package
npm run deploy:release:config
npm run deploy:release:build
npm run deploy:release:up
```

Stop it with:

```bash
npm run deploy:release:down
```

The release Compose file includes health checks for PostgreSQL, Redis, API and Web. API/Web startup is gated by dependency health where applicable.

## 5. Manual package deployment

Release artifacts are written to:

```text
dist-packages/honeydo-release-<version>.tgz
```

After extracting on a Linux server:

```bash
tar -xzf honeydo-release-<version>.tgz
cd honeydo-release-<version>
cp .env.example .env
sh ./install-release.sh
sh ./deploy-release-config.sh
sh ./deploy-release-build.sh
sh ./deploy-release-up.sh
sh ./deploy-release-restart.sh
```

The extracted package includes `HONEYDO-MANUAL.md` plus root-level `.sh` and `.cmd` scripts for manual install, config validation, image build, start, restart and stop; invoke shell scripts with `sh ./<script>.sh` for cross-platform package compatibility.

## 6. Helm/K3s boundary

`charts/honeydo` remains the intended future Kubernetes boundary for Honeydo-owned workloads, but it still needs full Kubernetes templates before it can replace Docker Compose as the primary release installer.

When Helm/K3s becomes active, it should continue to preserve these boundaries:

- Honeydo owns Web/API/Worker and business data access.
- Waggle is installed and operated externally.
- `/internal/*` remains private.
- Agent writes still require ActionPlan confirmation.
