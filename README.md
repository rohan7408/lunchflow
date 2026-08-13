<div align="center">

# LunchFlow (LaunchFlow)

**Enterprise-Grade Multi-Tenant SaaS Platform for Food Service, Catering & Lunch Allowance Management**

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg?style=for-the-badge&logo=github)](https://github.com/rohan7408/lunchflow)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16.3-black.svg?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11.0-red.svg?style=for-the-badge&logo=nestjs)](https://nestjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-7.9-2D3748.svg?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED.svg?style=for-the-badge&logo=docker)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](./LICENSE)

*A full-stack, production-grade monorepo designed for high-concurrency SaaS applications. Offers multi-tenant organization isolation, interactive analytical dashboards, thermal slip printing, CSV bulk data processing, background queue workers, and custom OKLCH dark/light theme systems.*

</div>

---

## Highlights & Key Features

- **Multi-Tenant SaaS Architecture**: Complete workspace & data isolation per organization with Role-Based Access Control (`OWNER`, `MANAGER`, `EMPLOYEE`).
- **Interactive Analytical Dashboard**: Powered by **Shadcn Area Charts** (Recharts) with smooth Bezier splines, dynamic domain scaling, 14-day gross volume metrics, and top-selling product breakdowns.
- **Products & Menu Catalog**: Real-time inventory tracking, low-stock warning indicators, search filters, and modal item management.
- **Customer Directory & Bulk CSV Import**: Smart CSV importer featuring case-insensitive header matching, client-side preview tables, and bulk creation endpoints.
- **Order Management & Printable Thermal Slips**: Real-time order status tracking (`PENDING`, `CONFIRMED`, `PROCESSING`, `COMPLETED`, `CANCELLED`) with instant thermal slip printer output.
- **Invoices & Payment Processing**: Automated invoice generation, payment status management, Stripe reference tracking, and receipt printing.
- **High-Performance Backend**: Built with NestJS 11, PostgreSQL, Prisma 7, Redis L2 caching, BullMQ background workers, and rate-limiting throttlers.
- **Modern Design System**: Built with Tailwind CSS, Radix UI primitives, OKLCH color palettes, fluid typography (Plus Jakarta Sans & Inter), and flicker-free theme switches.

---

## Technology Stack

| Layer | Technology | Key Capabilities |
| :--- | :--- | :--- |
| **Frontend Web** | Next.js 16 (Turbopack), React 19, TypeScript 5 | Server Actions, App Router, Radix UI Primitives, Lucide Icons |
| **Styling & UI** | Tailwind CSS, OKLCH Color Tokens | Modern Indigo & Emerald palette, Dark/Light mode hydration |
| **Charts & Data** | Recharts, Shadcn UI Chart components | Smooth Area Chart, Custom Glassmorphism Tooltips, Reference Lines |
| **Backend REST API** | NestJS 11, Express, TypeScript | Modular Architecture, Guards, Interceptors, Swagger OpenAPI |
| **Database & ORM** | PostgreSQL 16, Prisma ORM 7 | Transactional queries, strict migrations, connection pooling |
| **Cache & Async Queue** | Redis 7, BullMQ | L2 response caching, rate limiting, background notification jobs |
| **Tooling & Package** | pnpm 9 (Workspaces), tsx | Fast monorepo builds, type-checking, cross-package linking |

---

## System Architecture

```mermaid
graph TD
    User([User Browser / Client]) <-->|HTTPS / REST| NextApp[Next.js Web App - Port 3000]
    NextApp <-->|JSON / JWT Auth| NestAPI[NestJS REST API - Port 3001]
    
    subgraph Core Infrastructure
        NestAPI <-->|Prisma ORM| Postgres[(PostgreSQL 16 Database)]
        NestAPI <-->|Cache & Session| Redis[(Redis 7 In-Memory Cache)]
        NestAPI -->|Async Jobs| BullMQ[BullMQ Job Queue]
        BullMQ --> Worker[BullMQ Worker App]
    end
    
    Worker -->|Send Emails & Notifications| ExternalServices[Notification Services]
```

---

## Repository Structure

```text
LunchFlow/
├── apps/
│   ├── web/                # Next.js 16 frontend application (Port 3000)
│   ├── api/                # NestJS 11 REST API backend (Port 3001)
│   └── worker/             # BullMQ background job processing worker
├── packages/
│   ├── shared/             # Shared utilities (currency formatting, tax, math)
│   ├── types/              # Monorepo TypeScript interfaces & domain DTOs
│   └── config/             # Shared ESLint, Prettier, and TypeScript configs
├── docs/                   # System documentation & improvement plan
├── render.yaml             # Render Blueprint deployment definition
├── product.csv             # Sample product catalog CSV dataset
├── cus.csv                 # Sample customer directory CSV dataset
├── docker-compose.yml      # Local infrastructure orchestrator (Postgres + Redis)
└── pnpm-workspace.yaml     # pnpm Monorepo configuration
```

---

## Quick Start & Installation

### Prerequisites

Ensure you have the following installed on your machine:
- **Node.js**: `v20.0.0` or higher
- **pnpm**: `v9.0.0` or higher
- **Docker & Docker Compose** (for PostgreSQL and Redis containers)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/rohan7408/lunchflow.git
cd lunchflow
pnpm install
```

### 2. Launch Infrastructure Services

Start PostgreSQL and Redis in detached mode:

```bash
docker compose up -d
```

### 3. Database Migration & Seed Simulation

Initialize the database schema and populate with rich seed data from `product.csv` and `cus.csv`:

```bash
# Run Prisma migrations
pnpm --filter @launchflow/api prisma:migrate

# Seed database with sample products, customers, 14-day orders, invoices, and payments (Development Only)
pnpm --filter @launchflow/api prisma:seed
```

### 4. Start Development Applications

Launch all monorepo applications in watch mode:

```bash
pnpm dev
```

- **Frontend Application**: `http://localhost:3000`
- **REST API Backend**: `http://localhost:3001`
- **Worker Process**: Background worker listening to BullMQ queues

---

## Default Admin Credentials (Local Development Only)

For testing and reviewing the populated operational dashboard locally:

| Property | Value |
| :--- | :--- |
| **Login URL** | `http://localhost:3000/login` |
| **Admin Email** | `admin@demo.com` |
| **Admin Password** | `admin1234` |
| **Organization Workspace** | `Demo Company` |

> [!IMPORTANT]
> Demo admin seeding is automatically disabled when `NODE_ENV=production`. Production Super Admin accounts must be created using the trusted CLI provisioning command below.

---

## Production Super Admin Provisioning

Super Admin accounts are created through a secure one-time CLI utility rather than public endpoints or automatic production seeds.

### 1. Provisioning Command
Set your credentials in environment variables and execute `admin:create`:

```bash
SUPERADMIN_EMAIL="admin@yourdomain.com" SUPERADMIN_PASSWORD="YourStrongPassword123!" pnpm --filter @launchflow/api admin:create
```

### 2. Provisioning Against Render Production Database
To provision a Super Admin account on a deployed Render PostgreSQL instance from your local machine:

```bash
DATABASE_URL="postgresql://user:pass@ep-xyz.render.com/lunchflow" SUPERADMIN_EMAIL="admin@yourdomain.com" SUPERADMIN_PASSWORD="YourStrongPassword123!" pnpm --filter @launchflow/api admin:create
```

### 3. Resetting a Super Admin Password
To securely reset the password of an existing platform Super Admin:

```bash
DATABASE_URL="postgresql://user:pass@ep-xyz.render.com/lunchflow" SUPERADMIN_EMAIL="admin@yourdomain.com" SUPERADMIN_NEW_PASSWORD="YourNewStrongPassword123!" pnpm --filter @launchflow/api admin:reset-password
```

*Passwords are hashed with bcrypt (12 salt rounds) and never stored or logged in plaintext. Resetting a password automatically revokes active refresh tokens and clears existing sessions.*

---

## Render Production Deployment

LunchFlow includes a production-ready Render Blueprint ([`render.yaml`](./render.yaml)).

### Deployment Steps
1. Connect your repository to Render.
2. Select **New Blueprint Instance**.
3. Render automatically provisions:
   - **`lunchflow-api`**: NestJS REST Web Service (`healthCheckPath: /api/v1/health`)
   - **`lunchflow-web`**: Next.js Frontend Web Service
   - **`lunchflow-db`**: Render PostgreSQL Database
   - **`lunchflow-redis`**: Render Key Value Instance
4. Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in the Render Dashboard.
5. Provision your initial Super Admin using `pnpm --filter @launchflow/api admin:create`.

---

## CSV Bulk Import Specifications

LunchFlow includes an intelligent CSV importer with header auto-matching:

### `product.csv` Sample Header Structure
```csv
Name,Price,Stock,Description
Deluxe Bento Box,14.99,45,Grilled teriyaki chicken with jasmine rice and sides
Matcha Latte,4.50,120,Organic ceremonial grade Japanese matcha with oat milk
Salmon Poke Bowl,16.50,30,Fresh Atlantic salmon with ponzu dressing
```

### `cus.csv` Sample Header Structure
```csv
Name,Email,Phone,Address,Notes
Acme Corporation,contact@acme.com,+1-555-0100,100 Tech Blvd,Corporate executive account
Sterling Cooper,reception@sterlingcooper.com,+1-555-1900,405 Lexington Ave,Daily lunch allowance
```

---

## Workspace Commands

Execute commands across workspace packages from the root directory:

```bash
# Type-check all packages across monorepo
pnpm typecheck

# Lint all codebases
pnpm lint

# Build all applications for production
pnpm build

# Provision a production Super Admin
pnpm --filter @launchflow/api admin:create

# Reset a Super Admin password
pnpm --filter @launchflow/api admin:reset-password

# Format codebase with Prettier
pnpm format
```

---

## License

This project is open-source software licensed under the [MIT License](./LICENSE).

---

<div align="center">
  <sub>Built by the LunchFlow Engineering Team</sub>
</div>
