# API

REST API under `/api/v1`. Consistent conventions for resources, pagination, filtering, search, and response envelopes.

## Response Envelope

```json
{
  "data": {},
  "meta": {
    "requestId": "..."
  }
}
```

## Pagination

```text
GET /api/v1/products?page=1&limit=20
```

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 250
  }
}
```

## Filtering / Search

```text
GET /api/v1/products?category=electronics
GET /api/v1/products?search=keyboard
```

## Authentication (Phase 1)

Implemented under `apps/api/src/auth`. All auth routes are under `/api/v1/auth`.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/auth/register` | Create account, hash password, send verification email. Returns `{ user, accessToken, refreshToken }`. |
| POST | `/auth/login` | Validate credentials, issue token pair. Returns `{ user, accessToken, refreshToken }`. |
| POST | `/auth/refresh` | Rotate refresh token (old one is revoked). Returns a new token pair. |
| POST | `/auth/logout` | Revoke the given refresh token. |
| POST | `/auth/verify-email` | Verify email using the emailed token. |
| POST | `/auth/forgot-password` | Email a reset link (always 200 to avoid user enumeration). |
| POST | `/auth/reset-password` | Set a new password, revoke all refresh tokens for the user. |
| GET | `/auth/me` | **Protected** (JWT bearer). Returns the current user. |
| POST | `/auth/switch-tenant` | **Protected** (JWT bearer). Switch the active organization; re-issues a token pair bound to it. Body: `{ organizationId, refreshToken }`. |

Security notes:

- Passwords hashed with bcrypt (12 rounds); never stored in plaintext.
- Access tokens are JWT (15m) and carry a `tenantId` claim (the active organization, `null` when the user belongs to none). Refresh tokens are opaque, stored as SHA-256 hashes in `refresh_tokens` (with the active `tenant_id`), and rotated on every use.
- Email-verification and password-reset tokens are random 64-char values, stored hashed, valid for 24 hours.
- Emails are sent via SMTP when configured; otherwise the link is logged to the console for local dev.

## Tenant context (Phase 3)

The tenant is **derived from the JWT**, never from client-supplied values. The `tenantId` claim on the access token selects the caller's active organization. Login/register default it to the user's first ACTIVE membership; `POST /auth/switch-tenant` changes it and rotates the refresh token so the tenant survives rotation. Tenant-scoped controllers (Phases 4+) enforce the claim with `TenantGuard` and read it via `@CurrentTenant()`.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/auth/switch-tenant` | Switch active org. Verifies an ACTIVE membership, revokes the provided refresh token, returns a new pair. |
| GET | `/tenant/context` | **Protected** (JWT + tenant). Returns `{ organization, role }` for the active tenant; 403 when no tenant or the membership was revoked. |

Cross-tenant isolation is tested in `apps/api/test/tenant.e2e-spec.ts`.

## Organizations (Phase 2)

Implemented under `apps/api/src/organizations`. All org routes are protected (JWT bearer) and live under `/api/v1`.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/organizations` | Create an organization. The creator becomes an `OWNER` member. Returns `{ organization, membership }`. |
| GET | `/organizations` | List organizations the user belongs to. |
| GET | `/organizations/:id` | Get an organization plus the caller's membership. |
| PATCH | `/organizations/:id` | Update `name` / `slug` (**Owner**). |
| GET | `/organizations/:id/members` | List members with their user info. |
| POST | `/organizations/:id/invitations` | Invite a member by email (**Owner/Manager**). Returns the invitation. |
| GET | `/organizations/:id/invitations` | List invitations. |
| PATCH | `/organizations/:id/members/:userId` | Change a member's role (**Owner**; MANAGER/EMPLOYEE only). |
| DELETE | `/organizations/:id/members/:userId` | Remove a member (**Owner**; cannot remove self or the owner). |
| POST | `/invitations/accept` | Accept an invitation using the emailed token; creates an ACTIVE membership. |

Role model: creating an org makes you `OWNER`. Owners can update settings, invite, change roles, and remove members. Managers can invite. Employees can read. Invited users become `EMPLOYEE`/`MANAGER` per the invitation.

Invitation flow: the invite link is emailed (`/accept-invitation?token=...`) and is valid for 7 days. Tokens are random 64-char values stored as SHA-256 hashes. Accepting requires the invited user to be signed in with the matching email.

## Products (Phase 4)

Implemented under `apps/api/src/products`. Routes are protected (JWT bearer + active tenant) and scoped to the caller's active organization via `TenantGuard` and `@CurrentTenant()`. Writes (create/update/delete) are restricted to `OWNER` and `MANAGER` roles; reads are open to all members.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/products` | Create a product. Body: `{ name, description?, price, stock, lowStockThreshold?, categoryId?, isActive? }` (**Owner/Manager**). |
| GET | `/products` | List the active tenant's products. Query: `page`, `limit` (max 100), `search`, `categoryId`, `sort` (`newest` default, `oldest`, `price_asc`, `price_desc`, `name`). Paginated. |
| GET | `/products/:id` | Get one product. |
| PATCH | `/products/:id` | Update a product (any subset of fields) (**Owner/Manager**). |
| DELETE | `/products/:id` | Delete a product (**Owner/Manager**). Returns 204. |

Pagination uses `buildPagination` from the `@launchflow/shared` package: `{ data, meta: { page, limit, total, totalPages } }`. `categoryId` must reference a category in the same tenant, otherwise 400. Prices are stored as `Decimal(10, 2)` and returned as JSON numbers.

Isolation and role gating are covered in `apps/api/test/products.e2e-spec.ts`.

## Customers (Phase 5)

Implemented under `apps/api/src/customers`. Routes are protected (JWT bearer + active tenant) and scoped to the caller's active organization. Writes (create/update/delete) are restricted to `OWNER` and `MANAGER`; reads are open to all members.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/customers` | Create a customer. Body: `{ name, email?, phone?, address?, notes? }` (**Owner/Manager**). |
| GET | `/customers` | List the active tenant's customers. Query: `page`, `limit` (max 100), `search` (matches name or email), `sort` (`newest` default, `oldest`, `name`, `email`). Paginated. |
| GET | `/customers/:id` | Get one customer. |
| PATCH | `/customers/:id` | Update a customer (any subset of fields; pass `null` to clear an optional field) (**Owner/Manager**). |
| DELETE | `/customers/:id` | Delete a customer (**Owner/Manager**). Returns 204. |

Search matches `name` or `email` case-insensitively. Optional fields can be cleared with `null` on update.

Isolation and role gating are covered in `apps/api/test/customers.e2e-spec.ts`.

## Orders (Phase 6)

Implemented under `apps/api/src/orders`. Routes are protected (JWT bearer + active tenant). Creating and reading orders is open to all ACTIVE members (employees take orders); changing status and deleting require `OWNER`/`MANAGER`.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/orders` | Create an order. Body: `{ customerId, items: [{ productId, quantity }], discount?, taxRate? (%), notes? }`. Decrements product stock atomically; returns `{ order }` with computed money fields. |
| GET | `/orders` | List the active tenant's orders. Query: `page`, `limit`, `search` (order number or customer name), `status`, `customerId`, `sort` (`newest` default, `oldest`, `total_asc`, `total_desc`). Paginated. |
| GET | `/orders/:id` | Get an order with its line items, customer, and creator. |
| PATCH | `/orders/:id/status` | Set an order status (**Owner/Manager**). Cancelling restores stock; moving out of `CANCELLED` decrements it again. |
| DELETE | `/orders/:id` | Delete an order (**Owner/Manager**). Restores stock; blocked with 400 once the order is invoiced. Returns 204. |

Money math (`subtotal`, `tax`, `discount`, `total`, line totals) uses the shared helpers (`calculateTax`, `calculateTotal`, `roundToCents`) from `@launchflow/shared`. Order numbers are sequential per tenant (`LF-000001`, ...). Line items snapshot `productName`/`unitPrice` so past orders survive product edits/deletion. Products must be active and belong to the tenant; customers must belong to the tenant.

Behavior is covered in `apps/api/test/orders.e2e-spec.ts`.

## Invoices (Phase 7)

Implemented under `apps/api/src/invoices`. Routes are protected (JWT bearer + active tenant). Reads are open to all members; creating, changing status, and deleting require `OWNER`/`MANAGER`.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/invoices` | Create an invoice from an order. Body: `{ orderId, dueDate?, issuedAt? }`. Copies the order's money and line items; returns `{ invoice }`. |
| GET | `/invoices` | List the active tenant's invoices. Query: `page`, `limit`, `search` (invoice number or customer name), `status`, `customerId`, `sort` (`newest` default, `oldest`, `total_asc`, `total_desc`). Paginated. |
| GET | `/invoices/:id` | Get an invoice with its line items, customer, order, and payments. |
| PATCH | `/invoices/:id/status` | Set an invoice status (**Owner/Manager**). Moving to `PAID` sets `paidAt` and completes the linked order; leaving `PAID` clears `paidAt`. |
| DELETE | `/invoices/:id` | Delete an invoice (**Owner/Manager**). Blocked with 400 for paid invoices or invoices with payments. Returns 204. |

Invoice numbers are sequential per tenant (`INV-000001`, ...). An order can only be invoiced once (400 on duplicates) and a cancelled order cannot be invoiced. Line items snapshot the order's product names and prices.

Behavior is covered in `apps/api/test/invoices.e2e-spec.ts`.

## Payments (Phase 8)

Implemented under `apps/api/src/payments`. Routes are protected (JWT bearer + active tenant). Reads are open to all members; recording, changing status, and deleting require `OWNER`/`MANAGER`.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/payments` | Record a payment against an invoice. Body: `{ invoiceId, amount, provider?, providerRef? }`. Created as `PENDING`; returns `{ payment }`. |
| GET | `/payments` | List the active tenant's payments. Query: `page`, `limit`, `search` (provider reference or invoice number), `invoiceId`, `status`, `sort` (`newest` default, `oldest`, `amount_asc`, `amount_desc`). Paginated. |
| GET | `/payments/:id` | Get a payment with its invoice. |
| PATCH | `/payments/:id/status` | Set a payment status (**Owner/Manager**). Succeeding sets `paidAt` and marks the invoice `PAID`; refunding/leaving `SUCCEEDED` clears `paidAt` and reverts the invoice to `SENT` when no other payments remain. |
| DELETE | `/payments/:id` | Delete a payment (**Owner/Manager**). Blocked with 400 for successful payments (refund instead). Returns 204. |

Payments cannot be recorded against a cancelled invoice, and total succeeded payments cannot exceed the invoice total (rejected with 400 at record time and when succeeding).

Behavior is covered in `apps/api/test/payments.e2e-spec.ts`.

## Dashboard (Phase 9)

Implemented under `apps/api/src/dashboard`. Routes are protected (JWT bearer + active tenant) and scoped to the caller's active organization; reads are open to all members.

| Method | Route | Description |
| --- | --- | --- |
| GET | `/dashboard/overview` | Tenant analytics: total and month-to-date revenue (from `SUCCEEDED` payments), open invoice count and outstanding balance (`SENT`/`OVERDUE`), order count by status, top 5 products by quantity sold (excluding cancelled orders), the 5 most recent orders, and a 14-day revenue series. |

Money values are returned as JSON numbers. Orders-by-status always includes every `OrderStatus` key (zero-filled), and `revenueByDay` always has exactly 14 entries ending today.

Behavior is covered in `apps/api/test/dashboard.e2e-spec.ts`.

## Redis caching and rate limiting (Phase 10)

**Caching.** List responses for products, customers, orders, invoices, and payments (keyed by the serialized query, 30s TTL) and the dashboard overview (60s TTL) are cached in Redis under `lf:cache:{tenantId}:{scope}:{key}` via `apps/api/src/redis`. Every write for a tenant invalidates that tenant's whole cache, so list/overview reads are always fresh after a mutation. If Redis is unavailable the cache and invalidation fail open (a warning is logged and the database is queried).

**Rate limiting.** A global `ThrottlerGuard` (backed by Redis for a distributed counter) protects every route. Limits are configurable via env:

| Variable | Default | Description |
| --- | --- | --- |
| `THROTTLE_ENABLED` | `true` | Set to `false` to disable throttling entirely. |
| `THROTTLE_TTL_MS` | `60000` | Window length in milliseconds. |
| `THROTTLE_LIMIT` | `100` | Max requests per window per client IP. |
| `THROTTLE_AUTH_TTL_MS` | `60000` | Window for the stricter auth routes. |
| `THROTTLE_AUTH_LIMIT` | `5` | Max requests per window on `register`, `login`, `verify-email`, `forgot-password`, and `reset-password`. |

Requests over the limit get `429 Too Many Requests`. Behavior is covered in `apps/api/test/cache.e2e-spec.ts` and `apps/api/test/rate-limit.e2e-spec.ts`.

## Resources (planned)```text
/auth/*  organizations/*  orders/*  invoices/*  payments/*  analytics/*
```

/auth/*  organizations/*  orders/*  invoices/*  payments/*  analytics/*
```

Swagger/OpenAPI documentation will be added to the NestJS app in a later phase.
