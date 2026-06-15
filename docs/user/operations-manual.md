# Honeydo Operations Manual

This is the single source of truth for installing, operating, upgrading and recovering Honeydo. Other deployment documents should link here instead of repeating operational steps.

Honeydo release deployment is one product Web application container plus infrastructure dependencies. Local development uses source processes for fast iteration.

## 1. Service inventory, ports and resources

| Track | Service | Purpose | Default endpoint / port | Persistent data | Minimum single-host baseline |
| --- | --- | --- | --- | --- | --- |
| release | `app` | Honeydo Web UI, `/api/v1/*`, `/internal/*`, `/waggle-provider/v1/*`, `/health` | `http://localhost:${HONEYDO_WEB_PORT:-3000}` | PostgreSQL/Redis | 1 CPU / 768 MiB+ |
| release | `postgres` | PostgreSQL/pgvector data store in managed DB mode | `${HONEYDO_POSTGRES_PORT:-15432}` -> container `5432` | `honeydo_release_postgres_data` | 1 CPU / 1 GiB+ |
| release | `redis` | Queue/cache dependency with AOF enabled | `${HONEYDO_REDIS_PORT:-6379}` -> container `6379` | `honeydo_release_redis_data` | 0.5 CPU / 256 MiB+ |
| development | `web` | Vite UI source process | `http://localhost:3000` | none | local workstation |
| development | `api` | Fastify API source process | `http://localhost:4000`; health `/health` | PostgreSQL/Redis | local workstation |
| development | `worker` | async worker boundary | no public port | PostgreSQL/Redis | local workstation |
| development | `postgres` | local dependency DB | `15432` -> container `5432` | `honeydo_development_postgres_data` | local Docker |
| development | `redis` | local dependency cache | `6379` -> container `6379` | `honeydo_development_redis_data` | local Docker |

Public ingress should expose only the Web app and intended product API routes. Keep `/internal/*` private. Protect `/waggle-provider/v1/*` with `HONEYDO_WAGGLE_PROVIDER_TOKEN` outside local development.

## 2. Configuration and secrets

Execution directory: repository root or extracted package root.

```bash
cp .env.example .env
```

Execution directory: repository root or extracted package root, PowerShell.

```powershell
Copy-Item .env.example .env
```

Important variables:

| Variable | Purpose | Release note |
| --- | --- | --- |
| `HONEYDO_DATABASE_MODE` | `managed` uses Compose PostgreSQL; `external` uses an externally hosted database. | `external` uses `docker-compose.release.external-db.yml` and requires `DATABASE_URL`. |
| `DATABASE_URL` | PostgreSQL connection string. | Managed release usually uses `postgresql://honeydo:honeydo@postgres:5432/honeydo`. |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Managed PostgreSQL bootstrap values. | Treat password as a secret on shared hosts. |
| `HONEYDO_WEB_PORT` | Host port for release Web app. | Default `3000`. |
| `HONEYDO_POSTGRES_PORT` / `HONEYDO_REDIS_PORT` | Host ports for managed dependencies. | Defaults `15432` and `6379`. |
| `HONEYDO_APP_TOKEN` | Optional product API bearer token. | Set before exposing beyond trusted local network. |
| `HONEYDO_AGENT_TOOL_TOKEN` | Internal Agent Tool API token. | Secret; required for trusted tool calls in non-local deployments. |
| `HONEYDO_DEV_TOKEN` | Developer-mode token. | Secret if Developer Mode is enabled. |
| `WAGGLE_URL` / `WAGGLE_TOKEN` | External Waggle control plane URL and bearer token. | Waggle is external; do not package Waggle secrets. |
| `HONEYDO_WAGGLE_CREATE_RUN` | Enables real remote Waggle run creation. | Keep `false` unless callbacks/tooling are configured. |
| `HONEYDO_WAGGLE_AUTO_SETUP` / `HONEYDO_WAGGLE_OBSERVE_SURFACES` | Use `@crewbeelab/waggle-sdk` to register Honeydo Provider, install Provider, create availability and optionally read resolved run surfaces. | Enable only after Waggle can reach `HONEYDO_WAGGLE_PROVIDER_BASE_URL`. |
| `HONEYDO_WAGGLE_CALLBACK_BASE_URL` / `HONEYDO_WAGGLE_CALLBACK_TOKEN` | Callback URL/token for Waggle events into Honeydo. | Secret token; callback route is internal. |
| `HONEYDO_WAGGLE_PROVIDER_BASE_URL` / `HONEYDO_WAGGLE_PROVIDER_TOKEN` / `HONEYDO_WAGGLE_PROVIDER_AUTH_REF` | Provider Protocol base URL/token/auth ref. | Token required outside local dev. Waggle auth refs use `env://...` or `secret://...`; local no-token setup uses `env://unused`. |
| `HONEYDO_WAGGLE_MODEL_*` | Optional run-scoped model provider settings. | Raw API keys must stay in local/server environment values only. |

Never commit or package real `.env`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, database dump, backup or local database files.

## 3. First release deployment

Use this flow on a Linux server after copying `artifacts/packages/honeydo-release-<version>.tgz` from a build machine.

Execution directory: directory containing the uploaded archive.

```bash
tar -xzf honeydo-release-<version>.tgz
```

Execution directory: extracted release package root, for example `honeydo-release-<version>/`.

```bash
cp .env.example .env
npm run setup
npm run config
npm run build
npm start
```

`npm run setup` installs dependencies, generates Prisma client, builds source artifacts and validates Prisma. `npm start` starts the Docker Compose release stack. App startup applies `npm run prisma:migrate:deploy` inside the product image before serving traffic.

## 4. Local Waggle integration

Waggle is external to Honeydo. Use Waggle Control Plane plus `@crewbeelab/waggle-sdk` `^0.8.4` so Honeydo can create session-bound runs, pass package-scoped `agentId` when configured, stream product-visible run events and let Waggle/PI drive the agent loop and tool execution.

1. Merge Honeydo tool definitions into the Waggle package Tool Registry seed.

Execution directory: Honeydo repository or extracted development package root.

```text
Source file: agent/product-integrations/honeydo/waggle-tool-registry.sample.json
Target file: <waggle-package-root>/config/tool-registry.sample.json
```

The target registry must contain all `honeydo.*` tools listed in the source file. Restart Waggle after updating the registry because Waggle seeds the public Tool Registry at startup.

2. Confirm Waggle is healthy and loaded Honeydo tools.

Execution directory: any shell.

```powershell
Invoke-RestMethod http://127.0.0.1:8787/waggle/v1/health
Invoke-RestMethod http://127.0.0.1:8787/waggle/v1/doctor
Invoke-RestMethod http://127.0.0.1:8787/waggle/v1/tools
```

3. Configure Honeydo to call Waggle through `@crewbeelab/waggle-sdk`.

Execution directory: Honeydo repository or extracted release package root.

```env
WAGGLE_URL="http://127.0.0.1:8787"
HONEYDO_WAGGLE_CREATE_RUN="true"
HONEYDO_WAGGLE_GATEWAY="sdk"
HONEYDO_WAGGLE_AUTO_SETUP="true"
HONEYDO_WAGGLE_OBSERVE_SURFACES="true"
# Optional package-scoped root agent. If unset, Waggle resolves the package default.
HONEYDO_WAGGLE_AGENT_ID=""
```

Honeydo uses SDK session-run APIs and calls Waggle `/runs/:id/execute`; Desktop/product clients should only send, stream, approve and display. Do not implement a local Honeydo tool loop for Waggle runs.

If Honeydo release and Waggle run in separate Docker Compose projects on Docker Desktop, configure Waggle-facing Honeydo URLs through the host gateway, not through the Honeydo Compose service name:

```env
HONEYDO_AGENT_TOOL_API_BASE_URL="http://host.docker.internal:3000"
HONEYDO_WAGGLE_PROVIDER_BASE_URL="http://host.docker.internal:3000/waggle-provider/v1"
HONEYDO_WAGGLE_CALLBACK_BASE_URL="http://host.docker.internal:3000"
```

For local no-token Provider verification, leave `HONEYDO_WAGGLE_PROVIDER_TOKEN` and `HONEYDO_WAGGLE_PROVIDER_AUTH_REF` empty; Honeydo will install the Provider with `auth: none` and `authRef: env://unused`. Outside trusted local development, set a real provider token in both Honeydo and Waggle and use `HONEYDO_WAGGLE_PROVIDER_AUTH_REF="env://HONEYDO_WAGGLE_PROVIDER_TOKEN"` or an equivalent secret ref.

## 5. Local development deployment

Execution directory: repository root or extracted development package root.

```bash
npm run install:development
npm run deploy:development:config
npm run deploy:development:up
```

Execution directory: repository root or extracted development package root.

```bash
npm run deploy:development:status
npm run deploy:development:logs
npm run deploy:development:down
```

Development logs are written under `runtime/development/`. The stop command preserves data volumes.

## 6. Build and publish package artifacts

Execution directory: repository root.

```bash
npm run lint
npm run test
npm run build:source
npm run build:release-package
```

Artifacts are written to `artifacts/packages/`. The release package includes only package-root user/operations documents plus runtime files needed to install and run Honeydo.

## 7. Upgrade and migrations

Before upgrade, keep the previous release package and create a verified database backup.

Execution directory: new extracted release package root.

```bash
cp ../honeydo-release-previous/.env .env
npm run config
npm run build
npm run restart
```

Migration behavior:

- Release startup runs `npm run prisma:migrate:deploy` in the app container.
- Manual migration validation can be run before restart.

Execution directory: extracted release package root.

```bash
npm run prisma:validate
npm run prisma:migrate:deploy
```

For `HONEYDO_DATABASE_MODE=external`, confirm the external database backup and migration policy with the database owner before running migrations.

## 8. Restart, stop, status and logs

Execution directory: extracted release package root.

```bash
npm run restart
npm run status
npm run logs
npm run stop
```

These commands preserve data volumes. `npm run logs` shows the latest Docker Compose service logs.

## 9. Health, ready and doctor checks

Honeydo currently exposes `/health`; Compose service health checks use that endpoint plus PostgreSQL/Redis health checks. Treat Web root `/` as the readiness smoke until a separate `/ready` endpoint exists.

Execution directory: extracted release package root for npm commands; any server shell for `curl`.

```bash
npm run config
npm run status
curl -f http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/health
curl -f http://127.0.0.1:${HONEYDO_WEB_PORT:-3000}/
```

Execution directory: repository root or development package root.

```bash
npm run ci:doctor
```

Expected health response:

```json
{"status":"ok","service":"honeydo"}
```

## 10. Data persistence and data-preserving commands

Compose project and volume names are fixed so data does not depend on the current directory name.

| Track | Compose project | Persistent volumes |
| --- | --- | --- |
| development | `honeydo-development` | `honeydo_development_postgres_data`, `honeydo_development_redis_data` |
| release | `honeydo-release` | `honeydo_release_postgres_data`, `honeydo_release_redis_data` |

Execution directory: extracted release package root. These commands preserve data:

```bash
npm start
npm run restart
npm run stop
```

Execution directory: repository root or development package root. These commands preserve data:

```bash
npm run deploy:development:up
npm run deploy:development:restart
npm run deploy:development:down
```

When `HONEYDO_DATABASE_MODE=external`, Honeydo does not create or delete the PostgreSQL Compose volume; `DATABASE_URL` points to the externally managed database. Redis remains Compose-managed unless replaced by future configuration.

## 11. Backup

Create and verify a backup before upgrade, rollback, clean reinstall or any destructive operation.

Execution directory: extracted release package root, managed DB mode.

```bash
docker compose -f docker-compose.release.yml exec postgres pg_dump -U honeydo -d honeydo > honeydo-backup.sql
```

Execution directory: extracted release package root, optional Redis backup for managed Redis.

```bash
docker compose -f docker-compose.release.yml exec redis redis-cli BGSAVE
```

For external DB mode, use the external database provider's backup tooling and retention policy instead of Compose volume commands.

## 12. Restore

Restore only into a target database that may be overwritten. Stop the app first unless you are following a database-owner approved online restore process.

Execution directory: extracted release package root, managed DB mode.

```bash
npm run stop
npm start
cat honeydo-backup.sql | docker compose -f docker-compose.release.yml exec -T postgres psql -U honeydo -d honeydo
npm run restart
```

If the backup came from an older release, run migration validation after restore.

Execution directory: extracted release package root.

```bash
npm run prisma:validate
npm run prisma:migrate:deploy
```

## 13. Dangerous deletion and clean reinstall

`data-reset` is the only supported data deletion entry. It is dry-run by default.

Execution directory: extracted release package root.

```bash
npm run data:reset
```

Dangerous command: the following command stops the release stack and permanently deletes Compose-managed release data volumes. Release reset refuses to run without `--backup-first`, but you must still create and verify the backup yourself.

Execution directory: extracted release package root.

```bash
npm run data:reset -- --confirm --backup-first
```

Execution directory: repository root or development package root. This permanently deletes Compose-managed development data volumes.

```bash
npm run deploy:development:data-reset -- --confirm
```

Do not run ad hoc `docker compose down -v`, `docker volume rm`, database drop/truncate, or filesystem deletion commands outside the explicit reset flow.

Clean reinstall after intentional data deletion:

Execution directory: extracted release package root.

```bash
npm run setup
npm run config
npm run build
npm start
```

## 14. Rollback

Rollback requires the previous package and a backup compatible with that package.

Execution directory: failed release package root.

```bash
npm run stop
```

Execution directory: previous known-good release package root.

```bash
cp ../honeydo-release-failed/.env .env
npm run config
npm run build
npm start
```

If the failed release applied migrations incompatible with the previous version, restore the pre-upgrade database backup before starting the previous package.

## 15. Troubleshooting

### Docker daemon unavailable

Fix: start Docker Desktop/Engine, ensure Linux containers are enabled on Windows, and ensure the current user can run Docker commands.

Execution directory: repository root or extracted package root.

```bash
npm run config
```

### Ports already in use

Edit `.env` and choose free host ports:

```env
HONEYDO_WEB_PORT=3001
HONEYDO_POSTGRES_PORT=15433
HONEYDO_REDIS_PORT=6380
```

Execution directory: extracted release package root.

```bash
npm run config
npm run restart
```

### API cannot connect to PostgreSQL

Managed release mode usually needs:

```env
DATABASE_URL=postgresql://honeydo:honeydo@postgres:5432/honeydo
```

Local development usually needs:

```env
DATABASE_URL=postgresql://honeydo:honeydo@localhost:15432/honeydo
```

Execution directory: extracted release package root.

```bash
npm run logs
```

### Remote Waggle runs do not start

Check `HONEYDO_WAGGLE_CREATE_RUN`, `WAGGLE_URL`, `WAGGLE_TOKEN`, callback base URL and callback token. Keep remote run creation disabled unless the external control plane can reach the configured callback URL.

Execution directory: extracted release package root.

```bash
npm run logs
```

## 16. Release package document policy

Release packages must not include source `docs/**`, development, product, architecture, project-view or internal-only documents. The package root may include only generated user/operations files:

- `README.md`
- `HONEYDO-MANUAL.md`
- `QUICKSTART-DEPLOYMENT.md`
- `QUICKSTART-CICD.md`
- `HONEYDO-PACKAGE.json`
- `release-manifest.json`
- `PACKAGE-INSPECT.json`
- `CHECKSUMS.sha256`
