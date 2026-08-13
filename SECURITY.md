# Security Policy

**LunchFlow is my personal open-source project and takes security seriously. The project aims to follow secure development practices across authentication, authorization, multi-tenant data isolation, database access, and production configuration.**

---

## Supported Versions

| Version / Branch | Supported |
| :--- | :--- |
| `main` (Latest) | Yes |
| Latest tagged release | Yes |
| Prior releases | No |
| Third-party deployments | Operator responsibility |

Security fixes and maintenance updates are applied to the active `main` branch and the latest tagged release if releases are available.

Self-hosted and third-party production deployments are the sole responsibility of their respective operators.

---

## Reporting a Vulnerability

If you discover a potential security vulnerability within LunchFlow, please report it responsibly.

### How to Report
- **Preferred Method**: Submit a report via [GitHub Private Vulnerability Reporting](https://github.com/rohan7408/lunchflow/security/advisories/new) in the repository's Security tab.
- **Alternative Method**: If private vulnerability reporting is unavailable, please contact the maintainer privately through their [GitHub Profile](https://github.com/rohan7408).

**Do not report security vulnerabilities through public GitHub Issues, Discussions, or Pull Requests.**

### What to Include
To assist with reviewing the issue, please include:
- A clear description of the vulnerability and its potential impact.
- Step-by-step reproduction instructions or a minimal proof of concept.
- The specific components, endpoints, or files involved.

### Response & Remediation
As a personal open-source project, response and resolution timelines are not guaranteed. However, the maintainer will make a reasonable effort to review legitimate reports and prioritize critical vulnerabilities where practical.

---

## Security Architecture & Implementation Overview

LunchFlow incorporates security controls across the application stack:

### 1. Multi-Tenant Data Isolation
- Data isolation per organization workspace is designed using explicit database filters (`tenantId`) and route guards (`TenantGuard`).
- Authenticated JWT access tokens carry tenant context claims derived server-side.
- Cross-tenant data isolation is covered by end-to-end test suites (`apps/api/test/tenant.e2e-spec.ts`).

### 2. Authentication & Authorization
- Role-Based Access Control (`OWNER`, `MANAGER`, `EMPLOYEE`) governs organization-level resource access.
- Platform administration routes are protected by `PlatformAdminGuard` verifying `isPlatformAdmin === true` in the database.

### 3. Super Admin CLI Management
- Super Admin accounts cannot be created or reset via public HTTP API endpoints or automated production seeds.
- Provisioning (`admin:create`) and password resets (`admin:reset-password`) are executed via trusted CLI utilities reading environment variables (`SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_NEW_PASSWORD`).
- Password resets automatically revoke active refresh tokens and delete existing sessions for that user within a database transaction.

### 4. Password Security
- User passwords are validated to enforce a minimum of 12 characters and a maximum of 72 characters.
- Passwords are hashed using `bcrypt` (12 salt rounds) via `bcryptjs`.

### 5. JWT & Session Handling
- Access tokens and refresh tokens use separate secret keys (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`).
- In production (`NODE_ENV=production`), application startup fails fast if `JWT_ACCESS_SECRET` is missing or configured with default placeholder values.

### 6. Database Access
- Database access is implemented using Prisma ORM parameterized queries.
- Remote connections to external databases (such as Render PostgreSQL) use TLS/SSL connection parameters in CLI utilities.

### 7. Rate Limiting & Sensitive Data Handling
- Authentication endpoints are throttled using NestJS Throttler backed by Redis storage to mitigate brute-force attempts.
- Passwords, connection strings, JWT secrets, and tokens are excluded from console logs and standard API error responses.

---

## Production Operator Guidance

Operators deploying LunchFlow to production are encouraged to observe the following operational practices:

- **Secrets Management**: Generate strong, independent strings for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Never commit `.env` files to source control.
- **Environment Configuration**: Set `NODE_ENV=production`. Automated demo seeding (`prisma:seed`) is strictly disabled outside `NODE_ENV=development`.
- **Network Security**: Restrict PostgreSQL and Redis network access to private networks or authorized IP allowlists. Use TLS/HTTPS for all production web traffic.
- **Secret Hygiene**: Use environment variables for `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` during CLI operations and clear them from shell history immediately after execution.
- **Maintenance**: Keep dependencies updated and monitor database backups, logs, and server health.

---

## Operator Responsibility Disclaimer

LunchFlow is open-source software provided under the [MIT License](./LICENSE). The security of any deployment depends on infrastructure configuration, network environment, secrets management, dependency updates, and operator practices. The project maintainer cannot guarantee the security of self-hosted, modified, or third-party deployments.
