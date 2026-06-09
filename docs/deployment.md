# Honeydo Deployment Baseline v0.2

Honeydo uses one deployment baseline from the first day: **K3s + Helm**. Docker Compose may be useful for ad-hoc local dependencies, but it is not the product deployment baseline.

For the current repository state, Docker Compose is also provided as the runnable release baseline while the Helm chart remains a skeleton. See `docs/cicd.md` for the command-level development and release flows.

## 1. Honeydo-owned workloads

The Honeydo chart in `charts/honeydo` owns only Honeydo-side workloads:

- `honeydo-web`
- `honeydo-api`
- `honeydo-worker`
- `migration-job`
- optional dependency values for PostgreSQL, Redis, MinIO and Caddy

Waggle is installed from its own repository/chart and is referenced by URL/token values. This repository must not contain Waggle source code.

## 2. Required private deployment topology

```text
Browser
  -> Caddy public route
  -> /api/v1/*      -> honeydo-api
  -> /dev/api/v1/*  -> honeydo-api with Developer Mode checks
  -> /*             -> honeydo-web

Waggle in-cluster service
  -> /internal/agent-tools/v1/*
  -> /internal/waggle-callbacks/v1/*

honeydo-api / honeydo-worker
  -> PostgreSQL / Redis / MinIO
```

`/internal/*` must not be reachable from public ingress.

## 3. Helm values shape

```yaml
global:
  domain: honeydo.local
  storageClass: local-path

honeydo:
  web:
    image: honeydo-web:0.2.0
  api:
    image: honeydo-api:0.2.0
    replicas: 1
  worker:
    image: honeydo-worker:0.2.0
    replicas: 1

waggle:
  external: true
  baseUrl: http://waggle-control-plane.waggle.svc.cluster.local:5000
  serviceTokenSecretName: waggle-honeydo-token

security:
  blockInternalRoutesFromIngress: true
  requireRunPermissionBoundary: true
  allowAgentShell: false
  allowAgentFilesystem: false
  allowAgentNetworkAny: false
```

## 4. Release checks

Before packaging a release:

```text
npm run lint
npm run test
npm run build
helm lint charts/honeydo
```

Production releases must also validate migration checksums, package hashes, tool schema hashes and policy hashes.

## 5. Current runnable scripts

Development quick verification:

```bash
npm run install:development
npm run deploy:development:up
npm run deploy:development:down
```

Release package and deployment baseline:

```bash
npm run install:release
npm run package:release
npm run deploy:release:up
npm run deploy:release:down
```

Artifacts are written to `dist-packages/`.
