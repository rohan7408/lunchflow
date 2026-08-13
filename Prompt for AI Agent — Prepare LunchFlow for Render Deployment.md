# Prompt for AI Agent — Prepare LunchFlow for Render Deployment

Prepare this codebase for production deployment on **Render**.

The deployment architecture should be:

- Next.js frontend → Render Web Service
- NestJS API → Render Web Service
- BullMQ worker → Render Background Worker
- PostgreSQL → Render Postgres
- Redis → Render Key Value

Use the existing monorepo structure and existing package names/scripts. Do not redesign the application or change business logic unless required for deployment compatibility.

Tasks:

1. Make the NestJS API Render-compatible.
   - Use `process.env.PORT` as the highest-priority production port.
   - Preserve existing local `API_PORT` support.
   - Fall back to port `3001`.
   - Bind NestJS to `0.0.0.0`.
   - Preserve the existing `/api/v1` global prefix.
   - Configure CORS using `FRONTEND_URL`.
   - Keep localhost development support.

2. Add or verify a public health-check endpoint suitable for Render.
   - Prefer:
     `GET /api/v1/health`
   - It must not require authentication.
   - Return HTTP 200 with a simple status response.

3. Prepare Prisma for production deployment.
   - Preserve `prisma migrate dev` for local development.
   - Add:
     `"prisma:deploy": "prisma migrate deploy"`
   - Keep Prisma Client generation explicit.
   - Do not automatically seed production data.
   - Do not run demo credentials or demo seed data during production deployment.

4. Verify API production scripts.
   - `build` must compile NestJS successfully.
   - `start:prod` must run the compiled production output.
   - `prisma:generate` must work.
   - `prisma:deploy` must work.

5. Verify the Next.js app for Render.
   - Ensure it builds with the existing pnpm workspace.
   - Ensure its production `start` command works.
   - Use an environment variable such as the existing frontend API URL variable to point to the deployed API.
   - Do not hardcode localhost API URLs in production paths.
   - Preserve local development behavior.

6. Verify the BullMQ worker for Render.
   - Ensure it can run as a long-lived process without exposing an HTTP server.
   - Ensure it connects through `REDIS_URL`.
   - Ensure it uses `DATABASE_URL` if database access is required.
   - Ensure it has production build/start scripts that work from the monorepo root.

7. Preserve pnpm monorepo compatibility.
   - Render services should be buildable from the repository root.
   - Do not restructure the monorepo.
   - Do not break `workspace:*` dependencies.
   - Assume Render Root Directory will be left blank.

8. Create a root-level `render.yaml` Blueprint if appropriate.

The Render Blueprint should define or support:

### API
Name:
`lunchflow-api`

Type:
Web Service

Build command conceptually:

```bash
corepack enable && pnpm install --frozen-lockfile && pnpm --filter @launchflow/api prisma:generate && pnpm --filter @launchflow/api build
```

Start command:

```bash
pnpm --filter @launchflow/api start:prod
```

Production migration command:

```bash
pnpm --filter @launchflow/api prisma:deploy
```

Health check:

```text
/api/v1/health
```

Environment variables:

```text
NODE_ENV=production
DATABASE_URL
REDIS_URL
JWT_SECRET
FRONTEND_URL
```

Do not hardcode secret values.

### Worker
Name:
`lunchflow-worker`

Type:
Background Worker

Build command using the existing worker package.

Start command using the existing production worker script.

Environment variables:

```text
NODE_ENV=production
DATABASE_URL
REDIS_URL
```

Include any additional variables only if the existing code actually requires them.

### Frontend
Name:
`lunchflow-web`

Type:
Web Service

Build using the existing `@launchflow/web` workspace package.

Start using the existing production Next.js start script.

Configure the existing frontend API environment variable to point to the public Render API URL.

Do not invent a new environment variable if the codebase already has one for the API base URL.

### PostgreSQL
Create/reference a Render Postgres database for LunchFlow.

The API should use its internal Render database URL through:

```text
DATABASE_URL
```

### Redis
Create/reference Render Key Value.

The API and worker should both use it through:

```text
REDIS_URL
```

9. Review all environment-variable usage across:
   - `apps/api`
   - `apps/web`
   - `apps/worker`

Produce a complete `.env.example` or update the existing one with every required variable, separated into clear sections for local development and Render production where useful.

Never commit real secrets.

10. Remove deployment blockers only.
    - Do not perform unrelated refactors.
    - Do not change API contracts.
    - Do not rename existing routes.
    - Do not change database schema unless deployment genuinely requires it.
    - Do not alter tenant isolation, authentication, authorization, billing, orders, products, customers, invoices, payments, or dashboard behavior.

11. Validate everything after making changes.

Run the appropriate commands, including at minimum:

```bash
pnpm --filter @launchflow/api prisma:generate
pnpm --filter @launchflow/api build
pnpm --filter @launchflow/web build
pnpm --filter @launchflow/worker build
```

Also verify production start commands where practical.

12. At the end, give me a concise deployment report containing:
   - files changed
   - deployment-related changes made
   - required Render services
   - required environment variables
   - exact Render build/start commands for web, API, and worker
   - migration command
   - health-check path
   - any remaining manual Render dashboard steps
   - any blockers or risks found

Make the actual code changes needed to make the repository Render-ready. Do not only provide recommendations.