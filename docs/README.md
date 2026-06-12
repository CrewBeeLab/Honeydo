# Honeydo Documentation

Honeydo documents are split by audience:

- [User and Operations Documentation](./user/README.md): how to use, build, package and deploy Honeydo.
- [Development Documentation](./development/README.md): product design, architecture, integration contracts, quality rules and implementation plans.

## Current deployment position

For the current single-user Honeydo Web application, Docker Compose is the primary runnable deployment path:

- Windows local development uses Node.js processes plus Docker Compose dependency containers.
- Linux server deployment uses `docker-compose.release.yml` for Web/API/Worker/PostgreSQL/Redis.
- Helm/K3s material is kept as a future production boundary and is not the current complete installer.

Start with [Operations Manual](./user/operations-manual.md) for build and deployment, and [User Manual](./user/user-manual.md) for product usage.
