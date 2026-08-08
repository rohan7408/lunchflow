# LaunchFlow — Git Roles & Workflow

This document defines how the LaunchFlow repository is branched, committed, and maintained.

## 1. Authorship

- Commits are always authored by the human developer, never by an AI assistant.
- The commit `user.name` / `user.email` must be the developer's identity
  (already configured in this repo):
  - name: `rohan`
  - email: `rohanpoudel88@gmail.com`
- Before committing, verify with:
  ```bash
  git config user.name
  git config user.email
  ```

## 2. Branching Strategy

- `main` is the stable, always-working branch.
- **Every feature/module/phase gets its own branch**, created from the latest `main`.
- Work must never be committed directly to `main`.

### Branch naming

```
phase/1-authentication
feature/products
feature/orders
fix/low-stock-alert
chore/docker-compose
docs/readme
```

### Workflow per module

```bash
# 1. Sync with latest main
git checkout main
git pull origin main

# 2. Create a dedicated branch for the module
git checkout -b feature/products

# 3. Work, commit, push (repeat as needed)
git add .
git commit -m "feat: add product CRUD with tenant isolation"
git push -u origin feature/products

# 4. Merge back only when the module is complete and tested
git checkout main
git pull origin main
git merge feature/products
git push origin main
```

## 3. Commit Message Rules

Use the Conventional Commits format:

```
<type>(<scope>): <subject>
```

| Type | When to use |
| --- | --- |
| `feat` | New feature or module |
| `fix` | Bug fix |
| `chore` | Tooling, config, dependencies |
| `docs` | Documentation only |
| `refactor` | Code change with no behavior change |
| `test` | Adding or updating tests |
| `perf` | Performance improvement |

Examples:

```text
feat(auth): add JWT access and refresh token flow
fix(products): enforce tenant isolation on list query
chore(docker): add worker container to compose
docs(readme): document local setup
test(orders): add integration test for order creation
```

Rules:

- One logical change per commit.
- Subject is imperative mood ("add", not "added").
- Subject is lowercase and under 72 characters.
- Never include AI-assistant credit or generated-by notes.

## 4. Definition of Done before pushing a branch

- `pnpm lint` passes
- `pnpm typecheck` passes
- `pnpm build` passes
- Tests pass for the module
- Code reviewed against the project rules in the plan (`Rule 1` — understand AI-generated code)
