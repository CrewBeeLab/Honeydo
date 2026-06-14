# Honeydo Deployment Baseline

This document describes deployment topology and boundaries only. For executable steps, commands, backups, restore, migration, rollback and troubleshooting, use the [Operations Manual](./operations-manual.md).

## Current baseline

Honeydo's current runnable baseline is Docker Compose:

- **Development**: source Web/API/Worker processes plus Docker Compose PostgreSQL/Redis dependencies.
- **Release**: one Honeydo `app` image plus PostgreSQL and Redis dependency containers.
- **External DB release**: one Honeydo `app` image plus Redis; PostgreSQL is externally managed through `DATABASE_URL`.
- **Helm/K3s**: future production boundary; current chart material is not the primary installer.

## Runtime topology

```text
Browser
  -> Honeydo app
  -> /api/v1/*                  -> same Honeydo app process
  -> /waggle-provider/v1/*      -> same Honeydo app process, token-protected outside local dev

Trusted service-to-service path only
  -> /internal/agent-tools/v1/*
  -> /internal/waggle-callbacks/v1/*

Honeydo app
  -> PostgreSQL
  -> Redis
  -> external Waggle, when configured
```

`/internal/*` must not be reachable from public ingress. Waggle remains external; Honeydo references it through URL/token/provider configuration and must not package Waggle Core source code.

## Stable deployment identifiers

| Track | Compose project | Persistent volumes |
| --- | --- | --- |
| development | `honeydo-development` | `honeydo_development_postgres_data`, `honeydo_development_redis_data` |
| release | `honeydo-release` | `honeydo_release_postgres_data`, `honeydo_release_redis_data` |

`HONEYDO_DATABASE_MODE=external` skips the Compose PostgreSQL service and does not create/delete the PostgreSQL volume. Redis remains Compose-managed in the current release baseline.

## Authoritative operations reference

All operational commands live in the [Operations Manual](./operations-manual.md) to avoid contradictory deployment handbooks.
