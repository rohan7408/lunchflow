# LaunchFlow — Production-Style Multi-Tenant SaaS
## Detailed Personal Project Plan

## 1. Project Overview

**LaunchFlow** is a production-style, multi-tenant SaaS platform for small and medium-sized businesses.

A business can create an organization, invite employees, manage customers/products/orders/invoices, track payments, and view analytics.

The project is designed to demonstrate practical full-stack engineering skills with:

- Next.js
- NestJS
- TypeScript
- PostgreSQL
- Redis
- Docker
- BullMQ
- WebSockets
- GitHub Actions
- Kubernetes
- Automated testing
- Production-style security and observability

### Main goal

Do not build this as "just another CRUD app."

The goal is to understand and demonstrate:

- Application architecture
- Authentication and authorization
- Multi-tenancy
- Database design
- API design
- Caching
- Background processing
- Real-time communication
- File storage
- Payments
- Rate limiting
- Testing
- Docker
- CI/CD
- Horizontal scaling
- Kubernetes deployment
- Monitoring and logging

---

# 2. High-Level Architecture

```text
                         Internet
                            |
                            v
                    ┌───────────────┐
                    │   Next.js     │
                    │   Frontend    │
                    └───────┬───────┘
                            |
                            v
                    ┌───────────────┐
                    │ Load Balancer │
                    │ / Ingress     │
                    └───────┬───────┘
                            |
                 ┌──────────┴──────────┐
                 v                     v
          ┌──────────────┐      ┌──────────────┐
          │ NestJS API 1 │      │ NestJS API 2 │
          └──────┬───────┘      └──────┬───────┘
                 |                     |
                 └──────────┬──────────┘
                            |
          ┌─────────────────┼─────────────────┐
          v                 v                 v
   ┌────────────┐    ┌────────────┐    ┌────────────┐
   │ PostgreSQL │    │   Redis    │    │ Object     │
   │            │    │            │    │ Storage    │
   └────────────┘    └─────┬──────┘    └────────────┘
                            |
                            v
                      ┌────────────┐
                      │ BullMQ     │
                      │ Workers    │
                      └────────────┘
```

Later:

```text
                    Kubernetes Cluster
                           |
          ┌────────────────┼────────────────┐
          v                v                v
     Next.js Pods     NestJS Pods      Worker Pods
                           |
                 ┌─────────┴─────────┐
                 v                   v
             PostgreSQL           Redis
```

---

# 3. Core Concepts

## 3.1 Multi-Tenancy

Each organization is a tenant.

Example:

```text
LaunchFlow
│
├── Acme Corporation
│   ├── Users
│   ├── Products
│   ├── Customers
│   ├── Orders
│   └── Invoices
│
├── ABC Store
│   ├── Users
│   ├── Products
│   ├── Customers
│   ├── Orders
│   └── Invoices
│
└── XYZ Services
    ├── Users
    ├── Products
    ├── Customers
    ├── Orders
    └── Invoices
```

The initial version should use a **shared PostgreSQL database with shared tables and tenant_id columns**.

Example:

```text
products

id
tenant_id
name
price
stock
created_at
updated_at
```

Every tenant-owned query must enforce tenant isolation.

Never allow:

```sql
SELECT * FROM products WHERE id = $1;
```

Instead:

```sql
SELECT *
FROM products
WHERE id = $1
AND tenant_id = $2;
```

The backend should derive the tenant from authenticated context rather than trusting a tenant ID supplied by the client.

---

# 4. User Roles

Initial roles:

## Owner

Can:

- Manage organization
- Invite users
- Remove users
- Change roles
- Manage billing
- Manage products
- Manage customers
- Manage orders
- Manage invoices
- View analytics

## Manager

Can:

- Manage products
- Manage customers
- Manage orders
- Manage invoices
- View analytics
- Manage assigned employees

Cannot:

- Delete organization
- Manage billing
- Change owner

## Employee

Can:

- View permitted products
- Create orders
- View customers
- Update assigned records

Cannot:

- Manage organization
- Manage billing
- Change roles

## Platform Admin

Global LaunchFlow administrator.

Can:

- View organizations
- Suspend organizations
- View platform analytics
- View audit logs
- Monitor usage

Platform admins are different from organization users.

---

# 5. Technology Stack

## Frontend

- Next.js
- TypeScript
- Tailwind CSS
- React
- TanStack Query
- React Hook Form
- Zod
- Chart library
- WebSocket client

## Backend

- NestJS
- TypeScript
- REST API
- WebSockets
- JWT authentication
- Guards
- DTO validation
- Swagger/OpenAPI

## Database

- PostgreSQL
- Prisma or TypeORM

Choose one ORM and understand the SQL underneath it.

## Infrastructure

- Redis
- BullMQ
- Docker
- Docker Compose
- Kubernetes
- Nginx/Ingress

## CI/CD

- GitHub
- GitHub Actions
- Docker image builds

## Testing

- Jest
- Supertest
- Playwright

---

# 6. Repository Structure

Recommended monorepo:

```text
launchflow/
│
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── ...
│   │
│   ├── api/
│   │   ├── src/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── organizations/
│   │   │   ├── products/
│   │   │   ├── customers/
│   │   │   ├── orders/
│   │   │   ├── invoices/
│   │   │   ├── payments/
│   │   │   ├── analytics/
│   │   │   ├── notifications/
│   │   │   ├── audit/
│   │   │   └── common/
│   │   └── ...
│   │
│   └── worker/
│       ├── src/
│       │   ├── email/
│       │   ├── invoice/
│       │   ├── notifications/
│       │   └── ...
│       └── ...
│
├── packages/
│   ├── shared/
│   ├── config/
│   └── types/
│
├── infrastructure/
│   ├── docker/
│   ├── kubernetes/
│   └── nginx/
│
├── docs/
│   ├── architecture.md
│   ├── api.md
│   ├── database.md
│   └── decisions/
│
├── docker-compose.yml
├── package.json
└── README.md
```

---

# 7. Database Design

Core tables:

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

Potential relationships:

```text
User
 |
 +---- OrganizationMember ---- Organization
                                  |
                                  +---- Products
                                  |
                                  +---- Customers
                                  |
                                  +---- Orders
                                  |
                                  +---- Invoices
                                  |
                                  +---- Audit Logs
```

Order relationship:

```text
Customer
   |
   v
 Order
   |
   +---- Order Item ---- Product
   |
   v
 Invoice
   |
   v
 Payment
```

---

# 8. Phase 0 — Project Setup

## Tasks

- Create GitHub repository
- Initialize monorepo
- Configure TypeScript
- Configure ESLint
- Configure Prettier
- Configure environment variables
- Create Next.js application
- Create NestJS application
- Create worker application
- Configure PostgreSQL
- Configure Redis
- Create Docker Compose

## Docker services

```text
web
api
worker
postgres
redis
```

## Definition of Done

Running:

```bash
docker compose up
```

should start the development environment.

---

# 9. Phase 1 — Authentication

Build:

- Registration
- Login
- Logout
- Access token
- Refresh token
- Password hashing
- Forgot password
- Reset password
- Email verification
- Protected routes

Flow:

```text
Register
   |
   v
Create User
   |
   v
Hash Password
   |
   v
Create User Record
   |
   v
Send Verification Email
```

Login:

```text
Email + Password
       |
       v
Validate Credentials
       |
       v
Generate Access Token
       |
       v
Generate Refresh Token
       |
       v
Return Session
```

Do not store plaintext passwords.

---

# 10. Phase 2 — Organizations

After registration:

```text
User
 |
 v
Create Organization
 |
 v
User becomes Owner
```

Build:

- Create organization
- Update organization
- Organization settings
- Organization members
- Invite member
- Accept invitation
- Remove member
- Change member role

Invitation flow:

```text
Owner
  |
  v
Invite employee
  |
  v
Create invitation
  |
  v
Background job
  |
  v
Email invitation
  |
  v
Employee clicks link
  |
  v
Accept invitation
  |
  v
Create membership
```

---

# 11. Phase 3 — Multi-Tenant Authorization

This is one of the most important phases.

Create a request context:

```text
Request
  |
  v
JWT validation
  |
  v
User identified
  |
  v
Organization membership checked
  |
  v
Tenant context created
  |
  v
Controller
  |
  v
Service
  |
  v
Database query with tenant isolation
```

Every tenant-owned resource must be protected.

Test:

```text
User from Organization A
          |
          X
          |
Cannot access
          |
Organization B data
```

Create automated tests specifically for cross-tenant access.

---

# 12. Phase 4 — Products

Features:

- Create product
- Update product
- Delete product
- List products
- Search products
- Filter products
- Sort products
- Pagination
- Product categories
- Stock quantity
- Low-stock threshold

API examples:

```text
POST   /products
GET    /products
GET    /products/:id
PATCH  /products/:id
DELETE /products/:id
```

Implement:

- DTO validation
- Authorization
- Tenant isolation
- Pagination
- Database indexes

---

# 13. Phase 5 — Customers

Features:

- Create customer
- Update customer
- Delete customer
- Search customer
- Customer details
- Customer order history
- Customer invoice history

Customer page:

```text
Customer
├── Profile
├── Orders
├── Invoices
├── Payments
└── Activity
```

---

# 14. Phase 6 — Orders

Order creation:

```text
Customer
   |
   v
Select Products
   |
   v
Calculate subtotal
   |
   v
Calculate tax
   |
   v
Calculate discount
   |
   v
Calculate total
   |
   v
Create Order
   |
   v
Update Inventory
   |
   v
Create Invoice
```

Order statuses:

```text
PENDING
CONFIRMED
PROCESSING
COMPLETED
CANCELLED
```

Important:

Use database transactions for operations that must succeed or fail together.

---

# 15. Phase 7 — Invoices

Features:

- Generate invoice
- Invoice numbering
- Invoice PDF
- Download invoice
- Email invoice
- Invoice status

Example:

```text
INV-2026-000001
INV-2026-000002
INV-2026-000003
```

Invoice generation should eventually happen through a background worker.

---

# 16. Phase 8 — Payments

For a real project, use a payment provider available for your target market.

Build:

```text
Create payment
     |
     v
Payment provider
     |
     v
Webhook
     |
     v
NestJS
     |
     v
Verify webhook
     |
     v
Update payment
```

Never trust payment success information sent directly by the frontend.

Use webhooks as the authoritative confirmation mechanism.

---

# 17. Phase 9 — Redis

Introduce Redis after the core application works.

Use Redis for:

- API caching
- Rate limiting
- Temporary invitation data
- Job queues
- Real-time infrastructure
- Frequently accessed dashboard data

Example:

```text
GET /products
      |
      v
   Redis?
   /   \
 HIT   MISS
  |      |
  v      v
Return PostgreSQL
         |
         v
       Redis
         |
         v
       Return
```

Implement cache invalidation when products change.

---

# 18. Phase 10 — Background Jobs

Use BullMQ.

Queues:

```text
email
invoice
notification
analytics
```

Example:

```text
POST /invoices
       |
       v
Create invoice
       |
       v
Add job to queue
       |
       v
Return response
       |
       v
Worker processes job
       |
       +---- Generate PDF
       |
       +---- Upload PDF
       |
       +---- Send email
```

Add:

- Retry
- Exponential backoff
- Failed jobs
- Job status
- Dead-letter strategy where appropriate

---

# 19. Phase 11 — Notifications

Notification types:

```text
New order
Invoice created
Payment received
Low stock
Team invitation
Password reset
```

Support:

- In-app notifications
- Email notifications

Notification flow:

```text
Business event
      |
      v
NestJS
      |
      +---- Database notification
      |
      +---- WebSocket
      |
      +---- Background email job
```

---

# 20. Phase 12 — WebSockets

Implement real-time:

- Notifications
- Order updates
- Online status
- Dashboard updates

Example:

```text
Employee A creates order
        |
        v
NestJS
        |
        v
WebSocket gateway
        |
        v
Manager dashboard
        |
        v
"New order received"
```

---

# 21. Phase 13 — Analytics

Dashboard metrics:

```text
Total Revenue
Total Orders
Total Customers
Average Order Value
Conversion Rate
Outstanding Invoices
```

Charts:

- Revenue over time
- Orders over time
- Top products
- Top customers
- Sales by category

Do not calculate expensive analytics by loading every record into Node.js.

Use database aggregation and appropriate indexes.

---

# 22. Phase 14 — Audit Logs

Track important actions:

```text
User created product
User deleted product
Owner invited employee
Manager changed order
Owner changed employee role
Payment received
Invoice generated
```

Audit log:

```text
timestamp
user_id
organization_id
action
resource_type
resource_id
metadata
ip_address
```

Example:

```text
2026-08-08
john@example.com
UPDATE_PRODUCT
product: 123
price: 500 -> 550
```

---

# 23. Phase 15 — Security

Implement:

- Password hashing
- JWT validation
- Refresh token security
- Role-based authorization
- Tenant isolation
- DTO validation
- Rate limiting
- CORS
- Secure HTTP headers
- Input sanitization where appropriate
- File upload validation
- Webhook signature verification
- Audit logging
- Secret management
- Database least-privilege principles

Important security tests:

```text
Tenant A -> Tenant B data
Expected: 403 / 404

Employee -> Owner operation
Expected: 403

Unauthenticated -> protected API
Expected: 401

Invalid webhook
Expected: rejected
```

---

# 24. Phase 16 — Testing

## Unit Tests

Test:

- Services
- Utility functions
- Business rules

Example:

```text
calculateOrderTotal()
calculateTax()
checkStock()
```

## Integration Tests

Test:

```text
API
 |
 v
Database
```

Examples:

- Create product
- Create order
- Complete payment
- Generate invoice

## End-to-End Tests

Use Playwright.

Test:

```text
Register
  ↓
Create organization
  ↓
Invite employee
  ↓
Login employee
  ↓
Create product
  ↓
Create customer
  ↓
Create order
  ↓
Generate invoice
```

---

# 25. Phase 17 — Docker

Create production Dockerfiles.

Example:

```text
Docker Compose
│
├── web
├── api
├── worker
├── postgres
└── redis
```

Use:

- Multi-stage builds
- Non-root containers
- Small production images
- Health checks
- Environment variables
- Separate development and production configuration

---

# 26. Phase 18 — CI/CD

GitHub Actions pipeline:

```text
git push
   |
   v
GitHub Actions
   |
   +---- Lint
   |
   +---- Type check
   |
   +---- Unit tests
   |
   +---- Integration tests
   |
   +---- Build
   |
   +---- Docker image
   |
   +---- Security checks
   |
   v
Deploy
```

Do not deploy code that fails tests.

---

# 27. Phase 19 — Kubernetes

Only move to Kubernetes after the Docker deployment works.

Kubernetes resources:

```text
Namespace
│
├── Deployment: web
├── Deployment: api
├── Deployment: worker
├── Service: web
├── Service: api
├── ConfigMap
├── Secret
├── Ingress
└── HorizontalPodAutoscaler
```

Example:

```text
API traffic increases
       |
       v
CPU / memory increases
       |
       v
HPA detects load
       |
       v
2 API pods
       |
       v
3 API pods
       |
       v
4 API pods
```

Important concept:

Scaling the API does NOT mean creating a separate PostgreSQL database for every API pod.

Instead:

```text
API Pod 1 ─┐
API Pod 2 ─┤
API Pod 3 ─┤──> PostgreSQL
API Pod 4 ─┘
```

All API instances can use the same database, with proper connection pooling and database scaling strategies.

---

# 28. Phase 20 — Database Scaling

Learn and document:

- Indexes
- Query optimization
- Connection pooling
- Read replicas
- Caching
- Partitioning
- Database backups
- Connection limits

Do not prematurely create multiple databases.

First optimize:

```text
Bad query
   ↓
Indexes
   ↓
Caching
   ↓
Connection pooling
   ↓
Read replicas
   ↓
Partitioning / sharding if truly necessary
```

---

# 29. Phase 21 — Observability

Add:

- Structured logging
- Request IDs
- Error tracking
- Health checks
- Metrics
- Database monitoring
- Queue monitoring

Health endpoints:

```text
GET /health
GET /health/database
GET /health/redis
```

Example request flow:

```text
Request
  |
  +-- request_id
  |
  +-- user_id
  |
  +-- tenant_id
  |
  +-- response_time
  |
  v
Structured logs
```

---

# 30. Frontend Pages

## Public

```text
/
 /pricing
 /login
 /register
 /forgot-password
 /verify-email
```

## Application

```text
/dashboard

/products
/products/new
/products/:id

/customers
/customers/new
/customers/:id

/orders
/orders/:id

/invoices
/invoices/:id

/payments

/analytics

/notifications

/team

/settings
/settings/profile
/settings/organization
/settings/security
/settings/billing
```

## Admin

```text
/admin
/admin/organizations
/admin/users
/admin/audit-logs
/admin/system
```

---

# 31. Dashboard UI

Main dashboard:

```text
+------------------------------------------------+
| LaunchFlow                         🔔   Profile |
+------------------------------------------------+
|                                                |
| Revenue       Orders       Customers           |
| $124,580      3,842        8,291               |
|                                                |
+------------------------------------------------+
|                                                |
|             Revenue Chart                      |
|                                                |
|     ╭────╮                                     |
|  ╭──╯    ╰────╮                                |
|──╯             ╰────────                       |
|                                                |
+------------------------------------------------+
| Recent Orders                                  |
|                                                |
| #1001   John     $120       Completed          |
| #1002   Alex     $350       Processing         |
| #1003   Mike     $90        Completed          |
+------------------------------------------------+
```

---

# 32. API Design

Use consistent REST conventions.

Example:

```text
GET    /api/v1/products
POST   /api/v1/products
GET    /api/v1/products/:id
PATCH  /api/v1/products/:id
DELETE /api/v1/products/:id
```

Pagination:

```text
GET /products?page=1&limit=20
```

Filtering:

```text
GET /products?category=electronics
```

Search:

```text
GET /products?search=keyboard
```

Response format should be consistent.

Example:

```json
{
  "data": {},
  "meta": {
    "requestId": "..."
  }
}
```

For lists:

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

---

# 33. Documentation

Your GitHub repository should include:

## README

Explain:

- What LaunchFlow is
- Features
- Architecture
- Technology stack
- Local setup
- Environment variables
- Testing
- Deployment

## Architecture documentation

Explain:

- Frontend architecture
- Backend architecture
- Database architecture
- Multi-tenancy
- Redis
- Queues
- WebSockets
- Kubernetes

## Architecture Decision Records

Create documents such as:

```text
docs/decisions/
├── 001-shared-database-multitenancy.md
├── 002-jwt-authentication.md
├── 003-redis-caching.md
├── 004-background-jobs.md
└── 005-kubernetes-deployment.md
```

For every major decision, explain:

```text
Problem
Options
Decision
Why
Trade-offs
```

---

# 34. Development Order

Do NOT build all features simultaneously.

Follow this order:

```text
1. Project setup
       ↓
2. Database
       ↓
3. Authentication
       ↓
4. Organizations
       ↓
5. Multi-tenancy
       ↓
6. RBAC
       ↓
7. Products
       ↓
8. Customers
       ↓
9. Orders
       ↓
10. Invoices
       ↓
11. Payments
       ↓
12. Dashboard
       ↓
13. Redis
       ↓
14. Background jobs
       ↓
15. Notifications
       ↓
16. WebSockets
       ↓
17. Audit logs
       ↓
18. Testing
       ↓
19. Docker
       ↓
20. CI/CD
       ↓
21. Kubernetes
       ↓
22. Monitoring
       ↓
23. Performance testing
```

---

# 35. MVP

Do not spend months building everything before having a working product.

The first MVP should contain:

```text
Authentication
+
Organizations
+
RBAC
+
Products
+
Customers
+
Orders
+
Invoices
+
Dashboard
```

MVP definition:

```text
User registers
      ↓
Creates organization
      ↓
Invites employee
      ↓
Creates products
      ↓
Creates customers
      ↓
Creates order
      ↓
Creates invoice
      ↓
Views dashboard
```

Once this works, add infrastructure complexity.

---

# 36. Advanced Version

After MVP:

```text
Redis
+
BullMQ
+
WebSockets
+
Payments
+
Audit Logs
+
File Storage
+
Testing
+
Docker
+
CI/CD
+
Kubernetes
+
Monitoring
```

This becomes the portfolio version.

---

# 37. Performance Testing

Create a test scenario:

```text
100 users
1,000 users
10,000 simulated users
```

Measure:

- Requests per second
- Average latency
- p95 latency
- p99 latency
- Error rate
- CPU
- Memory
- Database connections
- Redis performance

Example:

```text
Without cache:

GET /dashboard
Average: 300ms

With cache:

GET /dashboard
Average: 35ms
```

The numbers above are examples; measure your actual application.

---

# 38. Scaling Experiment

Create an experiment where:

```text
1 API Pod
   ↓
Load test
   ↓
High CPU
   ↓
HPA
   ↓
2 API Pods
   ↓
3 API Pods
   ↓
4 API Pods
```

Then document:

- What changed?
- Did latency improve?
- What became the bottleneck?
- Did PostgreSQL become the bottleneck?
- Did Redis help?
- How many DB connections were created?

This is excellent material for interviews.

---

# 39. Portfolio Requirements

Your final GitHub repository should show:

- Clean code
- Meaningful commits
- Good README
- Architecture diagram
- Database diagram
- API documentation
- Screenshots
- Docker setup
- Tests
- CI/CD
- Kubernetes manifests
- Performance results
- Architecture decisions

Do not just show screenshots.

Show **why the system was designed this way**.

---

# 40. Interview Questions This Project Should Prepare You For

You should eventually be able to answer:

### Backend

- How does NestJS dependency injection work?
- Why use guards?
- How does JWT authentication work?
- How do refresh tokens work?
- How do you implement RBAC?
- How do you validate DTOs?
- How do you handle transactions?

### Database

- Why PostgreSQL?
- Why these indexes?
- What is a database transaction?
- What happens when 10 API servers access PostgreSQL?
- What is connection pooling?
- When would you use a read replica?
- How would you handle database scaling?

### Architecture

- Why Redis?
- Why background jobs?
- Why WebSockets?
- Why REST?
- How does multi-tenancy work?
- How do you prevent cross-tenant access?

### Kubernetes

- What is a Pod?
- What is a Deployment?
- What is a Service?
- What is Ingress?
- What is HPA?
- How does Kubernetes scale your API?
- What happens if an API pod crashes?

### System Design

- How would you handle 100,000 users?
- How would you handle 1 million requests/minute?
- What becomes the bottleneck first?
- How would you scale PostgreSQL?
- How would you prevent a single tenant from consuming all resources?

---

# 41. Suggested Milestones

## Milestone 1

```text
Next.js + NestJS + PostgreSQL
Authentication
```

## Milestone 2

```text
Organizations
Multi-tenancy
RBAC
```

## Milestone 3

```text
Products
Customers
Orders
```

## Milestone 4

```text
Invoices
Payments
Dashboard
```

## Milestone 5

```text
Redis
BullMQ
Notifications
WebSockets
```

## Milestone 6

```text
Testing
Security
Audit logs
```

## Milestone 7

```text
Docker
CI/CD
```

## Milestone 8

```text
Kubernetes
Autoscaling
Monitoring
```

## Milestone 9

```text
Load testing
Optimization
Documentation
```

---

# 42. Rules for Building the Project

## Rule 1

Do not copy code blindly from AI.

If AI generates a service, controller, database query, or Kubernetes manifest, understand:

- What it does
- Why it exists
- What happens if it fails
- What alternatives exist

## Rule 2

Do not add technology just for the resume.

For example:

```text
Redis
```

should exist because you have a caching/queue/rate-limit problem.

```text
Kubernetes
```

should exist because you want to learn container orchestration and scaling.

## Rule 3

Build first, optimize second.

Do not start with:

```text
Kubernetes
Microservices
Kafka
10 databases
20 Redis clusters
```

Start with:

```text
Next.js
NestJS
PostgreSQL
```

Then introduce complexity when there is a reason.

## Rule 4

Understand the database.

Do not let the ORM hide SQL completely.

Learn:

- SELECT
- JOIN
- GROUP BY
- indexes
- transactions
- constraints
- EXPLAIN
- isolation levels

## Rule 5

Every major feature should have tests.

---

# 43. Final Project Architecture

The final version should roughly look like:

```text
                         USERS
                           |
                           v
                     ┌───────────┐
                     │ Next.js   │
                     └─────┬─────┘
                           |
                           v
                    ┌──────────────┐
                    │   Ingress    │
                    └──────┬───────┘
                           |
              ┌────────────┼────────────┐
              v            v            v
           API Pod      API Pod      API Pod
              |            |            |
              └────────────┼────────────┘
                           |
          ┌────────────────┼─────────────────┐
          v                v                 v
     PostgreSQL          Redis          Object Storage
          |                |
          |                v
          |            BullMQ
          |                |
          |                v
          |             Workers
          |                |
          └────────────────┘

                    Observability
                         |
             ┌───────────┼───────────┐
             v           v           v
           Logs       Metrics     Errors
```

---

# 44. Definition of "Finished"

The project is finished when you can demonstrate this complete flow:

```text
1. User registers
        ↓
2. Verifies email
        ↓
3. Creates organization
        ↓
4. Becomes Owner
        ↓
5. Invites employee
        ↓
6. Employee accepts invitation
        ↓
7. Owner creates products
        ↓
8. Employee creates customer
        ↓
9. Employee creates order
        ↓
10. System generates invoice
        ↓
11. Payment is processed
        ↓
12. Notification is sent
        ↓
13. Dashboard updates
        ↓
14. Audit log is created
        ↓
15. Background jobs process asynchronously
        ↓
16. Redis handles caching/queues
        ↓
17. Docker runs the application
        ↓
18. GitHub Actions tests and builds it
        ↓
19. Kubernetes deploys it
        ↓
20. HPA scales API pods under load
```

At that point, LaunchFlow is no longer just a portfolio CRUD application.

It is a **production-style full-stack system that gives you practical experience with application architecture, distributed systems concepts, DevOps, and scalability.**
