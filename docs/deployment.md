# PlanBee Deployment Baseline v0.2

PlanBee uses one deployment baseline from the first day: **K3s + Helm**. Docker Compose may be useful for ad-hoc local dependencies, but it is not the product deployment baseline.

## 1. PlanBee-owned workloads

The PlanBee chart in `charts/planbee` owns only PlanBee-side workloads:

- `planbee-web`
- `planbee-api`
- `planbee-worker`
- `migration-job`
- optional dependency values for PostgreSQL, Redis, MinIO and Caddy

BeeLoop is installed from its own repository/chart and is referenced by URL/token values. This repository must not contain BeeLoop source code.

## 2. Required private deployment topology

```text
Browser
  -> Caddy public route
  -> /api/v1/*      -> planbee-api
  -> /dev/api/v1/*  -> planbee-api with Developer Mode checks
  -> /*             -> planbee-web

BeeLoop in-cluster service
  -> /internal/agent-tools/v1/*
  -> /internal/harness-callbacks/v1/*

planbee-api / planbee-worker
  -> PostgreSQL / Redis / MinIO
```

`/internal/*` must not be reachable from public ingress.

## 3. Helm values shape

```yaml
global:
  domain: planbee.local
  storageClass: local-path

planbee:
  web:
    image: planbee-web:0.2.0
  api:
    image: planbee-api:0.2.0
    replicas: 1
  worker:
    image: planbee-worker:0.2.0
    replicas: 1

beeloop:
  external: true
  baseUrl: http://beeloop-control-plane.beeloop.svc.cluster.local:5000
  serviceTokenSecretName: beeloop-planbee-token

security:
  blockInternalRoutesFromIngress: true
  requireCapabilityToken: true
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
helm lint charts/planbee
```

Production releases must also validate migration checksums, package hashes, tool schema hashes and policy hashes.
