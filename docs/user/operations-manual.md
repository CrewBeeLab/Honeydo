# Honeydo Operations Manual

This manual explains how to build and deploy Honeydo during development and on a Linux server.

Current deployment position:

- **Windows local development**: Node.js runs Web/API/Worker; Docker Compose runs PostgreSQL and Redis dependencies.
- **Linux server release deployment**: Docker Compose runs Web/API/Worker/PostgreSQL/Redis from `docker-compose.release.yml`.
- **Helm/K3s**: kept as a future production boundary; the chart is currently a skeleton and is not the primary installer.

## 1. Prerequisites

### Windows development machine

- Windows 10/11.
- Node.js compatible with the repository scripts. Current local environment has been validated with Node 24; CI uses Node 22.
- npm.
- Docker Desktop with Linux containers enabled.
- Git.

### Linux server

- Linux host with Docker Engine and Docker Compose plugin.
- Node.js and npm for package install/build scripts.
- Ability to open the required ports or place Honeydo behind a reverse proxy.
- Optional external Waggle control plane if remote Agent runs are enabled.

## 2. Environment files

Copy the example file before running locally or on a server:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Do not commit `.env` or real tokens.

Important variables:

| Variable | Purpose | Local default |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. | `postgresql://honeydo:honeydo@localhost:15432/honeydo` for local dependencies. |
| `HONEYDO_DATABASE_MODE` | `managed` uses the Compose database service; `external` skips the Compose database and uses `DATABASE_URL`. | `managed`. |
| `HONEYDO_APP_TOKEN` | Optional product API bearer token. | Empty for local unauthenticated development. |
| `HONEYDO_AGENT_TOOL_TOKEN` | Internal Agent Tool API token. | Empty only for local development. |
| `HONEYDO_DEV_TOKEN` | Developer-mode token. | Empty for local development. |
| `WAGGLE_URL` | External Waggle control plane URL. | `http://127.0.0.1:8787`. |
| `WAGGLE_TOKEN` | Waggle bearer token. | Empty. |
| `HONEYDO_WAGGLE_CREATE_RUN` | Enables real remote Waggle run creation. | `false`. |
| `HONEYDO_WAGGLE_GATEWAY` | Waggle gateway mode; `sdk` by default, `http` for fallback. | `sdk`. |
| `HONEYDO_WAGGLE_PROVIDER_BASE_URL` | Base URL for Honeydo Provider Protocol endpoint. | `http://localhost:4000/waggle-provider/v1`. |
| `HONEYDO_WAGGLE_PROVIDER_TOKEN` | Bearer token expected by `/waggle-provider/v1/*` in non-local deployments. | Empty locally. |

For model-provider variables, keep raw API keys only in local/server environment values. Do not commit them.

## 3. Windows local development deployment

Use this path while developing or validating the Web application locally.

### 3.1 Install dependencies

```powershell
npm run install:development
```

This runs `npm ci` and Prisma client generation.

### 3.2 Validate Docker Compose dependency config

```powershell
npm run deploy:development:config
```

### 3.3 Start the local development stack

```powershell
npm run deploy:development:up
```

This starts:

- PostgreSQL/pgvector through `docker compose` on host port `15432`.
- Redis through `docker compose` on host port `6379`.
- API through `npm run dev:api` on `http://localhost:4000`.
- Web through `npm run dev:web` on `http://localhost:3000`.
- Worker through `npm run dev:worker`.

Open:

```text
http://localhost:3000
```

Health check:

```powershell
Invoke-WebRequest http://localhost:4000/health
```

### 3.4 Logs and status

```powershell
npm run deploy:development:status
npm run deploy:development:logs
```

Development logs are written under `runtime/development/`.

### 3.5 Stop the local stack

```powershell
npm run deploy:development:down
```

## 4. Build and package artifacts

### 4.1 Local quality gates

```bash
npm run lint
npm run test
npm run build
npm run ci:local
```

### 4.2 Development package

```bash
npm run build:development-package
```

Output:

```text
artifacts/packages/honeydo-development-<version>.tgz
```

### 4.3 Release package

```bash
npm run build:release-package
```

Output:

```text
artifacts/packages/honeydo-release-<version>.tgz
```

Generated packages include:

- `release-manifest.json` for release packages and `HONEYDO-PACKAGE.json` for package metadata.
- `HONEYDO-MANUAL.md`
- Standard npm product commands for setup, build, start, stop, status and logs.
- `QUICKSTART-CICD.md` and `QUICKSTART-DEPLOYMENT.md`.

## 5. Linux server release deployment

Use this path when deploying Honeydo as a server-hosted Web application.

### 5.1 Upload and extract the release package

Copy `artifacts/packages/honeydo-release-<version>.tgz` to the server, then:

```bash
tar -xzf honeydo-release-<version>.tgz
cd honeydo-release-<version>
cp .env.example .env
```

Edit `.env` for server values. For a single-host Compose deployment, the default internal service names are usually correct:

```env
DATABASE_URL=postgresql://honeydo:honeydo@postgres:5432/honeydo
HONEYDO_WAGGLE_CREATE_RUN=false
HONEYDO_AGENT_TOOL_API_BASE_URL=http://app:3000
HONEYDO_WAGGLE_PROVIDER_BASE_URL=http://app:3000/waggle-provider/v1
```

Set non-empty tokens before exposing the service beyond localhost or a trusted private network.

### 5.2 Install dependencies and build app artifacts

```bash
npm run setup
```

### 5.3 Validate release Compose config

```bash
npm run config
```

### 5.4 Build the release Docker image

```bash
npm run build
```

### 5.5 Start Honeydo

```bash
npm start
```

The release Compose stack starts:

- `app` on host port `${HONEYDO_WEB_PORT:-3000}`. This single product container serves the Web UI, API routes, Agent Tool routes and Provider Protocol routes.
- `postgres` on host port `${HONEYDO_POSTGRES_PORT:-15432}`.
- `redis` on host port `${HONEYDO_REDIS_PORT:-6379}`.

Health checks gate service startup for PostgreSQL, Redis and the Honeydo app.

### 5.6 Check status and logs

```bash
npm run status
npm run logs
```

Application health endpoint:

```bash
curl -f http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/health
```

Web endpoint:

```bash
curl -f http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/
```

### 5.7 Restart Honeydo

```bash
npm run restart
```

### 5.8 Stop Honeydo

```bash
npm run stop
```

## 6. Reverse proxy and network boundary

For a public server, place Honeydo behind Caddy, Nginx or another reverse proxy.

Expose only the user-facing Web/API routes that you intend to serve. Do **not** publicly expose:

```text
/internal/*
```

If Waggle needs to reach Honeydo internal tool or callback endpoints, route those over a private network or trusted service-to-service path.

Recommended single-user baseline:

- Public: Web UI and `/api/v1/*` if needed by the Web frontend.
- Private/trusted only: `/internal/agent-tools/v1/*`, `/internal/waggle-callbacks/v1/*`.
- Protected: `/waggle-provider/v1/*` with `HONEYDO_WAGGLE_PROVIDER_TOKEN` outside local development.

## 7. Data and backup notes

Compose project names and volume names are fixed so restart/redeploy does not depend on the current directory name:

| Track | Compose project | Persistent data volumes |
| --- | --- | --- |
| development | `honeydo-development` | `honeydo_development_postgres_data`, `honeydo_development_redis_data` |
| release | `honeydo-release` | `honeydo_release_postgres_data`, `honeydo_release_redis_data` |

If `HONEYDO_DATABASE_MODE=external`, Honeydo does not create or delete the Compose database volume for that track; `DATABASE_URL` points to the externally managed database.

Release database data managed by Compose is stored in the Compose volume key:

```text
honeydo_release_postgres
```

The fixed Docker volume name is:

```text
honeydo_release_postgres_data
```

Before destructive maintenance, back up PostgreSQL data with standard PostgreSQL tooling, for example `pg_dump` from inside or alongside the container.

Stopping the stack does not remove volumes:

```bash
npm run deploy:release:down
```

These commands preserve data by default:

```bash
npm run deploy:development:up
npm run deploy:development:restart
npm run deploy:development:down
npm run deploy:release:up
npm run deploy:release:restart
npm run deploy:release:down
```

The only supported data deletion entry is `data-reset`. It is a dry-run unless `--confirm` is provided; release also requires `--backup-first`:

```bash
npm run deploy:development:data-reset
npm run deploy:development:data-reset -- --confirm
npm run deploy:release:data-reset
npm run deploy:release:data-reset -- --confirm --backup-first
```

Do not run ad hoc `docker compose down -v`, `docker volume rm`, database drop/truncate, or filesystem data deletion commands outside this explicit data-reset flow.

## 8. Troubleshooting

### Docker daemon unavailable

Symptom:

```text
failed to connect to the docker API ...
```

Fix:

- Windows: start Docker Desktop and ensure Linux containers are enabled.
- Linux: start Docker Engine and ensure the current user can run Docker commands.

### Ports already in use

Change host ports in `.env`:

```env
HONEYDO_WEB_PORT=3001
HONEYDO_POSTGRES_PORT=15433
HONEYDO_REDIS_PORT=6380
```

Then rerun config validation and start commands.

### API cannot connect to PostgreSQL

For release Compose, `DATABASE_URL` should usually point to the Compose service name `postgres`, not `localhost`:

```env
DATABASE_URL=postgresql://honeydo:honeydo@postgres:5432/honeydo
```

For Windows local development outside release Compose, use the host port:

```env
DATABASE_URL=postgresql://honeydo:honeydo@localhost:15432/honeydo
```

### Remote Waggle runs do not start

Check:

- `HONEYDO_WAGGLE_CREATE_RUN=true` only when remote run creation is intended.
- `WAGGLE_URL` and `WAGGLE_TOKEN` are correct.
- `HONEYDO_WAGGLE_CALLBACK_BASE_URL` is reachable by Waggle when callbacks are required.

## 9. Verification checklist

Before declaring a deployment ready:

```bash
npm run deploy:release:config
npm run deploy:release:build
npm run deploy:release:up
npm run deploy:release:status
curl -f http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/health
curl -f http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/
npm run deploy:release:down
```

For local development, use:

```powershell
npm run deploy:development:config
npm run deploy:development:up
Invoke-WebRequest http://localhost:4000/health
npm run deploy:development:down
```
