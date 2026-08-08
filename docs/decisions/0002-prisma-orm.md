# 0002 — Prisma as the ORM

**Status:** Accepted
**Date:** 2026-08-08

## Problem

LaunchFlow needs an ORM/query layer for PostgreSQL with migrations, type safety, and support for multi-tenant queries.

## Options

1. **Prisma 7** — schema-first, generated type-safe client, declarative migrations, `@prisma/adapter-pg` driver adapter.
2. **TypeORM** — decorator-based, closer to SQL, more manual migration control.

## Decision

Use **Prisma 7** with the `prisma-client` generator and the `@prisma/adapter-pg` driver adapter, configured via `prisma.config.ts`.

The client is generated in CommonJS (`moduleFormat = "cjs"`) to match the CJS NestJS app, and emitted to `apps/api/src/generated/prisma` so it compiles into the app's `dist/` output.

## Why

- Schema-first workflow makes the database design explicit and reviewable (supports the "understand the SQL underneath" goal via reading generated `migration.sql` files).
- Type-safe client prevents malformed queries at compile time.
- Migrations are declarative and auditable.
- Clean support for shared-database multi-tenancy with `tenantId` filters.

## Trade-offs

- Prisma 7 requires a driver adapter (`@prisma/adapter-pg`), adding a dependency.
- Less control over raw SQL than TypeORM for very complex queries (raw queries remain available via `$queryRaw`).
- Generated client adds files to `src/` that must be regenerated (`prisma generate`) after schema changes.
