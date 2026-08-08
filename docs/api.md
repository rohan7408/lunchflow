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

## Resources (planned)

```text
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
