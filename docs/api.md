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

Security notes:

- Passwords hashed with bcrypt (12 rounds); never stored in plaintext.
- Access tokens are JWT (15m). Refresh tokens are opaque, stored as SHA-256 hashes in `refresh_tokens`, and rotated on every use.
- Email-verification and password-reset tokens are random 64-char values, stored hashed, valid for 24 hours.
- Emails are sent via SMTP when configured; otherwise the link is logged to the console for local dev.

## Resources (planned)```text
GET    /api/v1/products
POST   /api/v1/products
GET    /api/v1/products/:id
PATCH  /api/v1/products/:id
DELETE /api/v1/products/:id

GET    /api/v1/customers
POST   /api/v1/customers
...

/auth/*  organizations/*  orders/*  invoices/*  payments/*  analytics/*
```

Swagger/OpenAPI documentation will be added to the NestJS app in a later phase.
