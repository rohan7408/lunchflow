# Database

Shared PostgreSQL database with shared tables and `tenant_id` columns. One database, many tenants.

## Core Tables

```text
users
organizations
organization_members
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

Every tenant-owned query must enforce isolation. Never write:

```sql
SELECT * FROM products WHERE id = $1;
```

Always:

```sql
SELECT *
FROM products
WHERE id = $1
  AND tenant_id = $2;
```

The `tenant_id` must come from the authenticated request context, never from the client.

## Ordering

Database setup (ORM + initial schema + migrations) is Phase 2 of the development order. The ORM choice (Prisma or TypeORM) is recorded in an ADR when made.
