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

## Seeded Data

`prisma/seed.ts` creates 25 permissions and 3 roles (OWNER, MANAGER, EMPLOYEE) with their permission mappings.
