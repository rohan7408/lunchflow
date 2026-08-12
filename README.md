# LaunchFlow

Production-style multi-tenant SaaS platform for small and medium-sized businesses.

A business can create an organization, invite employees, and manage customers, products, orders, invoices, payments, and analytics — with tenant isolation, background jobs, real-time updates, and production-style infrastructure.

> This is a portfolio/learning project. See [`LaunchFlow_Detailed_Project_Plan.md`](./LaunchFlow_Detailed_Project_Plan.md) for the full plan and [`docs/`](./docs) for technical documentation.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js, TypeScript, Tailwind CSS, TanStack Query, React Hook Form, Zod |
| Backend | NestJS, TypeScript, REST, JWT, Guards, Swagger/OpenAPI |
| Database | PostgreSQL, Prisma 7 |
| Cache / Queue | Redis, BullMQ |
| Infrastructure | Docker, Docker Compose, Kubernetes, Nginx |
| CI/CD | GitHub Actions |
| Testing | Jest, Supertest, Playwright |

## Repository Structure

```text
launchflow/
├── apps/
│   ├── web/        # Next.js frontend
│   ├── api/        # NestJS REST API
│   └── worker/     # BullMQ background workers
├── packages/
│   ├── shared/     # Shared utilities (tax/total calc, pagination)
│   ├── types/      # Shared domain types
│   └── config/     # Shared ESLint / Prettier configs
├── infrastructure/
│   ├── docker/
│   ├── kubernetes/
│   └── nginx/
├── docs/           # Architecture, API, database, ADRs
├── docker-compose.yml
├── package.json
└── README.md
```

## Local Setup

Requirements: Node 20+, pnpm 9+, Docker.

```bash
# 1. Install dependencies
pnpm install

# 2. Start infrastructure (PostgreSQL + Redis)
docker compose up -d

# 3. Start all apps in dev mode
pnpm dev
# or individually:
pnpm dev:web      # http://localhost:3000
pnpm dev:api      # http://localhost:3001
pnpm dev:worker
```

Copy `.env.example` to `.env` and adjust values as needed.

### Database (optional for dev)

```bash
pnpm --filter @launchflow/api prisma:migrate    # create/apply the migration
pnpm --filter @launchflow/api prisma:seed       # seed roles and permissions
```

## Available Commands

```bash
pnpm dev          # run all apps in watch mode
pnpm build        # build all apps and packages
pnpm lint         # lint all apps and packages
pnpm typecheck    # type-check all apps and packages
pnpm format       # format with Prettier
```

## Roadmap / Phases

See `docs/architecture.md` for the phase breakdown. Current status: **Phase 10 — Redis caching and rate limiting** (done).

| Phase | Scope |
| --- | --- |
| 0 | Project setup, monorepo, Docker Compose (done) |
| 1 | Authentication (done) |
| 2 | Organizations (done) |
| 3 | Multi-tenant authorization (done) |
| 4 | Products (done) |
| 5 | Customers (done) |
| 6 | Orders (done) |
| 7 | Invoices (done) |
| 8 | Payments (done) |
| 9 | Dashboard (done) |
| 10 | Redis caching and rate limiting (done) |
| 11+ | BullMQ background jobs, notifications, WebSockets, analytics, audit logs, security, testing, Docker, CI/CD, Kubernetes, monitoring |
