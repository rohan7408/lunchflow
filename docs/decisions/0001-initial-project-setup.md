# 0001 — Initial Project Setup

**Status:** Accepted  
**Date:** 2026-08-08

## Problem

Stand up the Phase 0 project structure for LaunchFlow: a multi-tenant SaaS monorepo with a Next.js frontend, NestJS API, BullMQ worker, PostgreSQL, and Redis.

## Options

1. **Single repository (monorepo)** with pnpm workspaces.
2. Separate repositories per app.
3. Monorepo with Turborepo for task orchestration.

## Decision

Use a **pnpm workspace monorepo** with this layout:

```text
apps/{web,api,worker}
packages/{shared,types,config}
infrastructure/{docker,kubernetes,nginx}
docs/
```

No Turborepo in Phase 0; pnpm's `-r` filters are enough for now.

## Why

- Shared code (types, utilities, configs) is versioned and consumed via `workspace:*` with a single `pnpm install`.
- Consistent tooling (TypeScript, ESLint, Prettier) across apps.
- Docker Compose starts infrastructure (PostgreSQL, Redis); apps run via `pnpm dev` until Phase 17.

## Trade-offs

- Monorepo coupling: a dependency change can affect multiple apps.
- Apps are added to Docker Compose later (Phase 17) rather than containerized from day one.
