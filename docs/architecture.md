# Architecture

LaunchFlow is a monorepo with a Next.js frontend, a NestJS REST API, and a BullMQ worker, backed by PostgreSQL and Redis.

```text
Internet
   |
   v
 Next.js (apps/web)
   |
   v
 NestJS API (apps/api)
   |         |
   |         +-- BullMQ queue
   |         v
   |       Worker (apps/worker)
   |
   +------> PostgreSQL
   +------> Redis
```

## High-Level Design

- **Multi-tenancy**: shared PostgreSQL database with shared tables and a `tenant_id` column on every tenant-owned table. The backend derives the tenant from the authenticated JWT, never from client-supplied values.
- **Authentication**: JWT access + refresh tokens (Phase 1). Passwords are hashed, never stored in plaintext.
- **Authorization**: role-based (Owner / Manager / Employee / Platform Admin). Every tenant-owned query must filter by `tenant_id`.
- **Caching**: Redis, introduced after the core app works (Phase 9). Cache invalidated on writes.
- **Background jobs**: BullMQ with email, invoice, notification, and analytics queues (Phase 10).
- **Real-time**: WebSockets for notifications and dashboard updates (Phase 12).

## Development Order

Do not build everything at once. Follow this order:

1. Project setup
2. Database
3. Authentication
4. Organizations
5. Multi-tenancy
6. RBAC
7. Products
8. Customers
9. Orders
10. Invoices
11. Payments
12. Dashboard
13. Redis
14. Background jobs
15. Notifications
16. WebSockets
17. Audit logs
18. Testing
19. Docker
20. CI/CD
21. Kubernetes
22. Monitoring
23. Performance testing

## Phase Breakdown

### Phase 0 — Project Setup (done)

- Monorepo with pnpm workspaces (`apps/*`, `packages/*`)
- Next.js app, NestJS API, and worker skeleton
- Shared TypeScript config, ESLint, Prettier
- Docker Compose with PostgreSQL and Redis
- Definition of done: `docker compose up` starts the dev infrastructure

### Later phases

- **Phase 1** — registration, login, JWT access/refresh tokens, email verification. Backend in `apps/api/src/auth`; Next.js auth pages (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`) + protected `/dashboard`. The web app keeps tokens in httpOnly cookies via server actions and rotates the refresh token on 401.
- **Phase 2** — organizations, invitations, member management. Backend in `apps/api/src/organizations`: create/update org, member roles (OWNER/MANAGER/EMPLOYEE), invite by email, accept invitation link, remove members. The creator becomes OWNER; invitations expire after 7 days. API smoke-tested; web UI not yet built.
- **Phase 3** — tenant context from JWT, cross-tenant access tests
- **Phases 4-8** — CRUD + business logic for products, customers, orders, invoices, payments
- **Phase 9+** — Redis caching/rate limiting, BullMQ jobs, notifications, WebSockets, analytics, audit logs, security hardening, testing, Docker production images, CI/CD, Kubernetes, observability

## Environment Services (Docker Compose)

`docker-compose.yml` currently provides:

- `postgres` (PostgreSQL 17)
- `redis` (Redis 7)

The `web`, `api`, and `worker` containers are added in Phase 17 (production Docker images). Until then the apps run locally via `pnpm dev` and connect to the containers.
