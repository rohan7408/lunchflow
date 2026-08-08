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

- **Phase 0** — Project Setup (done)

- Monorepo with pnpm workspaces (`apps/*`, `packages/*`)
- Next.js app, NestJS API, and worker skeleton
- Shared TypeScript config, ESLint, Prettier
- Docker Compose with PostgreSQL and Redis
- Definition of done: `docker compose up` starts the dev infrastructure

### Phase 1 — Authentication (done)

- Registration, login, JWT access/refresh tokens, email verification.
- Backend in `apps/api/src/auth`; Next.js auth pages (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`) + protected `/dashboard`.
- The web app keeps tokens in httpOnly cookies via server actions and rotates the refresh token on 401.

### Phase 2 — Organizations (done)

- Organizations, invitations, member management. Backend in `apps/api/src/organizations`.
- Create/update org, member roles (OWNER/MANAGER/EMPLOYEE), invite by email, accept invitation link, remove members.
- The creator becomes OWNER; invitations expire after 7 days. Web UI in `apps/web/src/app/organizations`.

### Phase 3 — Tenant context from JWT (done)

- The JWT access token carries an optional `tenantId` claim — the caller's active organization. The backend derives the tenant from the JWT, never from client-supplied values.
- `POST /auth/switch-tenant` switches the active organization and re-issues a token pair. Refresh tokens store the tenant so rotation preserves it.
- Initial tenant on login/register = the user's first ACTIVE membership.
- `GET /tenant/context` (guarded by `TenantGuard` + `@CurrentTenant`) returns the active organization and validates the membership is still active.
- Cross-tenant access tests in `apps/api/test/tenant.e2e-spec.ts` prove org data isolation and token/tenant behavior.
- Web: switching after create/accept + "Make active" affordance on the organizations page.

### Phase 4 — Products (done)

- Products CRUD with tenant isolation. Backend in `apps/api/src/products` (`ProductsController`, `ProductsService`, `ProductsModule`).
- Every query filters by the JWT-derived `tenantId`; writes are role-gated to OWNER/MANAGER via `OrganizationsService.requireRole`, reads are open to members.
- Pagination (`buildPagination` from `packages/shared`), search, category filter, and sorting (`newest`, `oldest`, `price_asc`, `price_desc`, `name`).
- Category ownership is validated on create/update (a category from another tenant is rejected with 400).
- E2E tests in `apps/api/test/products.e2e-spec.ts` cover CRUD, cross-tenant isolation, role gating, pagination/filtering/sorting, and the no-tenant guard. E2E runs are serial (`maxWorkers: 1`) because suites share the local database.
- Web UI in `apps/web/src/app/products` (list, create form, delete) with a nav link from the organizations page; write controls appear only for OWNER/MANAGER.

### Phase 5 — Customers (done)

- Customers CRUD with tenant isolation. Backend in `apps/api/src/customers` (`CustomersController`, `CustomersService`, `CustomersModule`).
- Same conventions as products: JWT-derived `tenantId` filtering, writes role-gated to OWNER/MANAGER, reads open to members.
- Pagination (`buildPagination`), search across `name` and `email`, and sorting (`newest`, `oldest`, `name`, `email`). Optional fields are clearable with `null` on update.
- E2E tests in `apps/api/test/customers.e2e-spec.ts` cover CRUD, cross-tenant isolation, role gating, pagination/search/sorting, and the no-tenant guard.
- Web UI in `apps/web/src/app/customers` (list, create form, delete) with a nav link from the organizations page; write controls appear only for OWNER/MANAGER.

### Phase 6 — Orders (done)

- Orders with line items and tenant isolation. Backend in `apps/api/src/orders` (`OrdersController`, `OrdersService`, `OrdersModule`).
- Any ACTIVE member can create and read orders; changing status and deleting are gated to OWNER/MANAGER via `OrganizationsService.requireRole`.
- `create` runs in a transaction: it validates the customer and products are tenant-scoped and active, decrements stock (rejected with 400 when insufficient), computes money with the shared `calculateTax`/`calculateTotal`/`roundToCents` helpers, and assigns a sequential per-tenant number (`LF-000001`, ...) with a P2002 retry loop. Line items snapshot `productName`/`unitPrice`.
- `PATCH /orders/:id/status` — cancelling restores stock; moving back out of `CANCELLED` decrements again. `DELETE` restores stock but is blocked with 400 once the order is invoiced.
- Pagination (`buildPagination`), search (number or customer name), status/customer filters, and sorting (`newest`, `oldest`, `total_asc`, `total_desc`).
- E2E tests in `apps/api/test/orders.e2e-spec.ts` cover money math, stock decrement/restore, sequencing, filters/search/sort, foreign-customer/product rejection, role gating (employees can create/read but not manage), cross-tenant isolation, the no-tenant guard, and the invoiced-delete block.
- Web UI in `apps/web/src/app/orders` (order list with status badges, create form with customer + product selects and line items, status change + delete for OWNER/MANAGER) with a nav link from the organizations page.

### Phase 7 — Invoices (done)

- Invoices with line items and tenant isolation. Backend in `apps/api/src/invoices` (`InvoicesController`, `InvoicesService`, `InvoicesModule`).
- Reads are open to members; creating, changing status, and deleting are gated to OWNER/MANAGER via `OrganizationsService.requireRole`.
- `POST /invoices` creates an invoice from an order (unique per order — duplicates and cancelled orders are rejected), copies the order's money and line-item snapshots, and assigns a sequential per-tenant number (`INV-000001`, ...).
- `PATCH /invoices/:id/status` — moving to `PAID` sets `paidAt` and completes the linked order; leaving `PAID` clears `paidAt`. `DELETE` is blocked for paid invoices or invoices with payments.
- Pagination (`buildPagination`), search (number or customer name), status/customer filters, and sorting (`newest`, `oldest`, `total_asc`, `total_desc`).
- E2E tests in `apps/api/test/invoices.e2e-spec.ts` cover money copying, number sequencing, cancelled/duplicate rejection, order completion on payment, filters/search/sort, delete restrictions, role gating, cross-tenant isolation, and the no-tenant guard.
- Web UI in `apps/web/src/app/invoices` (invoice list with status badges, create-from-order form with due date, status change + delete for OWNER/MANAGER) with a nav link from the organizations page.

### Phase 8 — Payments (done)

- Payments with tenant isolation. Backend in `apps/api/src/payments` (`PaymentsController`, `PaymentsService`, `PaymentsModule`).
- Reads are open to members; recording, changing status, and deleting are gated to OWNER/MANAGER via `OrganizationsService.requireRole`.
- `POST /payments` records a payment against an invoice (created `PENDING`); cancelled invoices are rejected and total succeeded payments cannot exceed the invoice total.
- `PATCH /payments/:id/status` — succeeding sets `paidAt` and marks the linked invoice `PAID`; refunding (or any transition out of `SUCCEEDED`) clears `paidAt` and reverts the invoice to `SENT` when no other succeeded payments remain. `DELETE` is blocked for succeeded payments (refund instead).
- Pagination (`buildPagination`), search (provider reference or invoice number), invoice/status filters, and sorting (`newest`, `oldest`, `amount_asc`, `amount_desc`).
- E2E tests in `apps/api/test/payments.e2e-spec.ts` cover recording, overpayment rejection, invoice PAID/SENT transitions, delete restrictions, role gating, cross-tenant isolation, and the no-tenant guard.
- Web UI in `apps/web/src/app/payments` (payment list with status badges, record-payment form with invoice select, status change + delete for OWNER/MANAGER) with a nav link from the organizations page.

### Phase 9 — Dashboard (done)

- Tenant analytics in `apps/api/src/dashboard` (`DashboardController`, `DashboardService`, `DashboardModule`). `GET /dashboard/overview` is protected and scoped to the active tenant; reads are open to all members.
- Metrics are computed in a single `$transaction`: total and month-to-date revenue from `SUCCEEDED` payments, open invoice count + outstanding (`SENT`/`OVERDUE`), order counts by status (zero-filled), top 5 products by quantity (excluding cancelled orders), 5 most recent orders, and a 14-day revenue series.
- E2E tests in `apps/api/test/dashboard.e2e-spec.ts` cover zeroed empty-tenant metrics, revenue filtering by succeeded payments, open-invoice aggregation, order status counts, product ranking excluding cancelled orders, recent-order ordering, cross-tenant isolation, and the no-tenant guard.
- Web UI in `apps/web/src/app/dashboard` renders stat cards, a 14-day revenue bar chart, top products, and recent orders, with the shared page header.

### Phase 10 — Redis caching and rate limiting (done)

- Redis infrastructure in `apps/api/src/redis` (`RedisModule` is `@Global`, exposes the shared `REDIS` ioredis client and `RedisCacheService`). The connection waits for `ready` on module init and logs connection errors; keys are tenant-scoped (`lf:cache:{tenantId}:{scope}:{key}`).
- **Caching** (`RedisCacheService.getOrSet`): list responses for products, customers, orders, invoices, and payments are cached for 30s keyed by serialized query; the dashboard overview for 60s. Every write (create/update/status/delete) calls `invalidateTenant`, so reads are always fresh after a mutation. Cache and invalidation are fail-open (a Redis error logs a warning and falls back to the database).
- **Rate limiting** (`@nestjs/throttler` v6 + `@nest-lab/throttler-storage-redis`): a global `APP_GUARD` `ThrottlerGuard` uses the shared Redis client for a distributed counter. Defaults from env: `THROTTLE_LIMIT=100` per `THROTTLE_TTL_MS=60000`; auth endpoints (register, login, verify-email, forgot/reset password) use a stricter `THROTTLE_AUTH_LIMIT=5`. `THROTTLE_ENABLED=false` disables throttling (e.g. in the e2e suite via `test/setup-tests.ts`).
- E2E tests: `apps/api/test/cache.e2e-spec.ts` (list is cached and invalidated on writes) and `apps/api/test/rate-limit.e2e-spec.ts` (429 beyond global and auth limits).

### Later phases

- **Phases 11+** — BullMQ jobs, notifications, WebSockets, analytics, audit logs, security hardening, testing, Docker production images, CI/CD, Kubernetes, observability

## Environment Services (Docker Compose)

`docker-compose.yml` currently provides:

- `postgres` (PostgreSQL 17)
- `redis` (Redis 7)

The `web`, `api`, and `worker` containers are added in Phase 17 (production Docker images). Until then the apps run locally via `pnpm dev` and connect to the containers.
