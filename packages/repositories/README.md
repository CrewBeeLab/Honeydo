# @honeydo/repositories

V0.3 repository boundary for migrating Honeydo from the current in-memory `HoneydoProductStore` scaffold to PostgreSQL-backed repositories.

This package intentionally defines interfaces first. It does **not** claim that Prisma/PostgreSQL is wired into the running API yet.

Milestone 1 target:

1. Implement a `PrismaRepositoryBundle` behind these contracts.
2. Move API/domain code from Map access to repository methods.
3. Keep in-memory implementations as test fixtures only.
4. Make production/dev default to PostgreSQL, with any in-memory dev stub gated by an explicit flag.
