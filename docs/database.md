# Database

Shared PostgreSQL database with shared tables and `tenantId` columns. One database, many tenants.

ORM: **Prisma 7** with the `@prisma/adapter-pg` driver adapter. Schema lives in `apps/api/prisma/schema.prisma`; the generated client is emitted to `apps/api/src/generated/prisma` (gitignored, regenerate with `prisma generate`).

## Commands

```bash
pnpm --filter @launchflow/api prisma:generate   # generate the Prisma client
pnpm --filter @launchflow/api prisma:migrate    # create/apply a migration (dev)
pnpm --filter @launchflow/api prisma:seed       # seed roles and permissions
```

## Tables

All tables use snake_case names and `tenantId` columns on tenant-owned resources.

```text
users
organizations
organization_members
invitations
roles
permissions
role_permissions

products
product_categories

customers

orders
order_items

invoices
invoice_items
payments

subscriptions

notifications

audit_logs

refresh_tokens

sessions
```

## Multi-Tenancy Rule

Every tenant-owned query must enforce isolation. Always filter by `tenantId`, which must come from the authenticated request context, never from the client:

```prisma
prisma.product.findFirst({
  where: { id: productId, tenantId },
});
```

## Membership & Invitations (Phase 2)

- `organization_members` links a user to an organization with a role (OWNER/MANAGER/EMPLOYEE) and status (PENDING/ACTIVE); the creator of an organization is inserted as OWNER/ACTIVE.
- `invitations` store the invited email, role, 7-day expiry, and status (PENDING/ACCEPTED/REVOKED). The emailed link token is stored in the `token` column as a SHA-256 hash (same pattern as email-verification / reset tokens); accept looks it up by hash. Accepting requires the signed-in user's email to match the invitation.

## Products (Phase 4)

- `products` (price `Decimal(10, 2)`, stock, low_stock_threshold, is_active, optional category) and `product_categories` are tenant-owned; every query filters by `tenantId`.
- Products reference a category through a nullable `categoryId`; deleting a category sets it to `NULL` (`onDelete: SetNull`). Categories are unique per tenant by name (`@@unique([tenantId, name])`).
- The API validates category ownership on write (a category from another tenant is rejected), returns prices as JSON numbers, and paginates via `buildPagination` from `packages/shared`.

## Customers (Phase 5)

- `customers` is tenant-owned (`name`, optional `email`/`phone`/`address`/`notes`) with indexes on `[tenantId]`, `[tenantId, email]`, and `[tenantId, name]`. Duplicate emails are allowed per tenant.
- Orders and invoices reference a customer with `onDelete: Restrict`, so deleting a customer fails once it has orders/invoices.
- The API validates tenant ownership on every read/write and paginates via `buildPagination` from `packages/shared`.

## Orders (Phase 6)

- `orders` (subtotal/tax/discount/total `Decimal(10, 2)`, status, optional notes) and `order_items` are tenant-owned. `order_items` reference `products` with a nullable `productId` (`onDelete: SetNull`) and snapshot `productName`/`unitPrice`/`lineTotal` so history survives product edits or deletion.
- Order numbers are sequential per tenant: `number` is `@@unique([tenantId, number])` and generated as `LF-000001`, `LF-000002`, ... inside the create transaction.
- Stock decrement uses a conditional `updateMany` with `stock: { gte: quantity }`, so insufficient stock aborts the transaction with 400. Cancelling an order restores stock; re-confirming from `CANCELLED` decrements again.
- Orders reference a customer with `onDelete: Restrict`; invoices reference an order, and deleting an invoiced order is rejected with 400.

## Invoices (Phase 7)

- `invoices` (subtotal/tax/total `Decimal(10, 2)`, status, optional due_date/issued_at/paid_at) and `invoice_items` are tenant-owned. An invoice references exactly one order (`orderId` is `@unique`) and one customer (`onDelete: Restrict`).
- Invoice numbers are sequential per tenant (`INV-000001`, ...). Creating an invoice copies the order's money and line-item snapshots (`description`, `quantity`, `unit_price`, `amount`); cancelled orders and already-invoiced orders are rejected.
- `invoices` reference orders with `onDelete: Restrict`; `payments` reference invoices with `onDelete: Cascade`. Deleting an invoice is blocked when it is `PAID` or has payments. Marking an invoice `PAID` sets `paid_at` and marks the linked order `COMPLETED`.

## Payments (Phase 8)

- `payments` (amount `Decimal(10, 2)`, status, optional provider/provider_ref, paid_at) are tenant-owned and reference an invoice with `onDelete: Cascade`.
- Recording a payment requires a non-cancelled invoice, and total `SUCCEEDED` payments for an invoice cannot exceed the invoice total (enforced at record time and again when succeeding).
- Succeeding a payment sets `paid_at` and marks the linked invoice `PAID`; refunding clears `paid_at` and reverts the invoice to `SENT` when no other succeeded payments remain. Successful payments cannot be deleted (refund instead).

## Dashboard (Phase 9)

The dashboard is read-only analytics over the existing tables - no new tables. Revenue is aggregated from `SUCCEEDED` payments, open invoices from `SENT`/`OVERDUE` invoices, order counts from `orders`, product rankings from `order_items` (excluding `CANCELLED` orders), and the daily revenue series from succeeded payments in the last 14 days. All queries are filtered by `tenantId`.

## Seeded Data

`prisma/seed.ts` creates 25 permissions and 3 roles (OWNER, MANAGER, EMPLOYEE) with their permission mappings.
