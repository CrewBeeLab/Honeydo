# Honeydo Documentation

Honeydo documents are organized by audience and content, not by release-package inclusion.

## Final documentation index

### User

- [User Manual](./user/user-manual.md): product concepts and day-to-day Todos / Agent / Council / Docs workflows.

### Operations

- [Operations Manual](./user/operations-manual.md): the only authoritative runbook for services, ports, resources, configuration, secrets, first deployment, local development deployment, upgrade, restart, stop, persistence, dangerous deletion, backup, restore, clean reinstall, migrations, health/ready/doctor checks, logs, troubleshooting and rollback.
- [CI/CD and Packaging Guide](./user/cicd.md): repository/package command index with execution directories.
- [Deployment Baseline](./user/deployment.md): topology and boundary reference; no duplicated runbook steps.

### Development

- [Development Documentation Index](./development/README.md): engineering contracts, API contracts, quality rules and implementation traces.
- `apps/*/README.md`, `packages/*/README.md`: workspace-local development notes.

### Architecture

- [Backend Architecture](./development/backend-architecture.md)
- [Backend Framework](./development/backend-framework-v0.3.md)
- [Framework Alignment](./development/framework-alignment.md)
- `infra/**/README.md`: infrastructure boundary notes.

### Product

- [Product Positioning](./development/product-positioning.md)
- [PRD](./development/prd.md)
- [PRD Traceability](./development/prd-traceability.md)
- `docs/product/metadata.json`

### Internal

- `docs/project-view/**`: deep-dive/internal project views.
- `agent/**/README.md`, `agent/**/*.md`: Agent package/internal prompt material.
- Test reports, generated reports and runtime state are not documentation source.

## Release package documentation policy

Release packages do not include source `docs/**` or internal/development/product/architecture documents. They contain only package-root generated user/operations files: `README.md`, `HONEYDO-MANUAL.md`, `QUICKSTART-DEPLOYMENT.md`, `QUICKSTART-CICD.md`, `HONEYDO-PACKAGE.json`, `release-manifest.json`, `PACKAGE-INSPECT.json`, and `CHECKSUMS.sha256`.
