# Honeydo CI/CD and Packaging Guide

This guide maps repository CI and package commands. It is not the deployment runbook; for deployment, backup, restore, migration, rollback and troubleshooting, use the [Operations Manual](./operations-manual.md).

## Command map

| Goal | Execution directory | Command |
| --- | --- | --- |
| Install developer environment | repository root | `npm run install:development` |
| Validate development Compose config | repository root | `npm run deploy:development:config` |
| Start development deployment | repository root | `npm run deploy:development:up` |
| Stop development deployment | repository root | `npm run deploy:development:down` |
| Preview development data reset | repository root | `npm run deploy:development:data-reset` |
| Build development package | repository root | `npm run build:development-package` or `npm run package:development` |
| Install release build dependencies | repository root | `npm run install:release` |
| Build release package | repository root | `npm run build:release-package` or `npm run package:release` |
| Validate release Compose config | repository root | `npm run deploy:release:config` |
| Build release Docker image | repository root | `npm run deploy:release:build` |
| Start release deployment from source tree | repository root | `npm run deploy:release:up` |
| Stop release deployment from source tree | repository root | `npm run deploy:release:down` |
| Preview release data reset | repository root | `npm run deploy:release:data-reset` |
| Full local CI gate | repository root | `npm run ci:local` |
| Inspect a release package | repository root | `npm run package:inspect -- artifacts/packages/honeydo-release-<version> release` |

## Package artifacts

Execution directory: repository root.

```bash
npm run build:development-package
npm run build:release-package
```

Artifacts are written to:

```text
artifacts/packages/honeydo-development-<version>.tgz
artifacts/packages/honeydo-release-<version>.tgz
```

The release package uses standard npm product commands from the extracted package root:

| Goal | Execution directory | Command |
| --- | --- | --- |
| Install/setup | extracted release package root | `npm run setup` |
| Validate config | extracted release package root | `npm run config` |
| Build image | extracted release package root | `npm run build` |
| Start | extracted release package root | `npm start` |
| Restart | extracted release package root | `npm run restart` |
| Stop | extracted release package root | `npm run stop` |
| Logs | extracted release package root | `npm run logs` |
| Status | extracted release package root | `npm run status` |
| Dry-run data reset | extracted release package root | `npm run data:reset` |

Dangerous deletion is documented only in the [Operations Manual](./operations-manual.md). Do not run destructive reset commands from a checklist without reading the consequences.

## Release package policy

Release packages must contain only user/operations documents at the package root and must exclude source `docs/**`, development, product, architecture, project-view and internal-only documents. `PACKAGE-INSPECT.json` records the package safety inspection.

## GitHub Actions

Pull request and main CI run discovery, doctor, Prisma validation, static diagnostics/build, product and Agent contract guards, API tests, Helm lint and implementation report.

Release CI builds the release package and product Docker image from the root `Dockerfile`.

## Release checklist

Execution directory: repository root.

```bash
npm run ci:local
npm run build:release-package
npm run package:inspect -- artifacts/packages/honeydo-release-<version> release
```

Execution directory: repository root, after release readiness is confirmed.

```bash
git tag v0.2.0
git push origin v0.2.0
```
