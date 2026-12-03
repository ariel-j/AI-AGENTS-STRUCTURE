---
name: api-design
description: 'REST API design standards: resource naming, HTTP methods and status codes, idempotency, pagination/filtering/sorting, versioning, RFC 9457 ProblemDetails errors, boundary validation, auth headers, backward-compatible changes, deprecation, and OpenAPI. Use when: designing a REST API, adding an endpoint, choosing status codes, API error format, pagination, API versioning, breaking change review, OpenAPI spec.'
---

# API Design

Rules for consistent, evolvable, secure REST APIs.

## Scope

- Language-agnostic contract rules. .NET implementation: see `dotnet`.
- Contract tests: see `integration-testing`.

## Resource Naming

- Plural nouns for collections: `/orders`, `/orders/{orderId}`.
- kebab-case path segments: `/payment-methods`, not `/paymentMethods`.
- camelCase JSON fields: `{"customerId": "..."}`.
- Nest one level max for ownership: `/customers/{customerId}/orders`.
- No verbs in paths; actions as sub-resources only when unavoidable: `POST /orders/{orderId}/cancellation`.
- IDs opaque strings (UUID/ULID); never expose sequential DB keys if enumeration matters.
- Timestamps ISO 8601 UTC: `2026-11-15T11:33:29Z`.

## Methods and Status Codes

| Method | Use | Success | Idempotent |
|---|---|---|---|
| GET | Read resource or collection | 200 | Yes |
| POST | Create / non-idempotent action | 201 + `Location` (create), 202 (async) | No (use key) |
| PUT | Full replace | 200 or 204 | Yes |
| PATCH | Partial update (JSON Merge Patch) | 200 or 204 | Should be |
| DELETE | Remove | 204 | Yes |

| Code | When |
|---|---|
| 400 | Malformed request, validation failure |
| 401 | Missing/invalid credentials |
| 403 | Authenticated but not allowed |
| 404 | Resource not found (or hidden from caller) |
| 409 | State conflict, duplicate, version mismatch |
| 412 | `If-Match` precondition failed |
| 415 | Unsupported `Content-Type` |
| 422 | Well-formed but semantically invalid (pick 400 or 422; be consistent) |
| 429 | Rate limited; include `Retry-After` |
| 500 | Unexpected server error |
| 503 | Dependency down / maintenance; include `Retry-After` |

## Idempotency and Concurrency

- POST that creates or charges: accept `Idempotency-Key` header; store key + response; replay on retry.
- Optimistic concurrency: return `ETag`; require `If-Match` on PUT/PATCH/DELETE; 412 on mismatch.

## Pagination, Filtering, Sorting

```
GET /orders?status=open&createdAfter=2026-01-01T00:00:00Z&sort=-createdAt,total&limit=50&cursor=eyJpZCI6...
```

```json
{
  "items": [{ "id": "ord_01H...", "status": "open", "total": 120.50 }],
  "nextCursor": "eyJpZCI6Im9yZF8wMUgifQ",
  "limit": 50
}
```

- Every list endpoint paginated; default `limit` 20-50, enforced max (e.g. 100).
- Cursor pagination by default; offset only for small, stable datasets.
- Filters as query params by field name; sort with `-` prefix for descending.
- Whitelist filterable/sortable fields; reject unknown ones with 400.

## Versioning

- URL major version: `/v1/orders`. Bump only for breaking changes.
- Non-breaking changes ship in the current version.
- Run old and new majors side by side until the old one's sunset date.

## Backward-Compatible Changes

| Safe (additive) | Breaking (new major) |
|---|---|
| Add optional request field | Remove or rename a field |
| Add response field | Change field type or format |
| Add new endpoint | Make optional field required |
| Add enum value (if clients told to tolerate unknowns) | Change status codes or error shape |
| Relax validation | Tighten validation, change defaults |

- Clients must ignore unknown fields; document it.
- Deprecate before removing: `Deprecation` and `Sunset` headers + `Link` to migration docs; announce; monitor usage.

## Errors: RFC 9457 ProblemDetails

`Content-Type: application/problem+json`

```json
{
  "type": "https://api.example.com/problems/validation-error",
  "title": "Validation failed",
  "status": 400,
  "detail": "One or more fields are invalid.",
  "instance": "/v1/orders",
  "traceId": "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
  "errors": {
    "email": ["Must be a valid email address."],
    "quantity": ["Must be between 1 and 100."]
  }
}
```

- Same shape for every error, every endpoint.
- `type` stable URI per error kind; clients branch on `type`, not `title`.
- Include `traceId` for support; never stack traces, SQL, or internal hostnames.

## Validation at the Boundary

- Validate every input at the API edge: type, format, range, length, required, enum.
- Reject unknown/extra fields on write when practical.
- Enforce body size limits; validate `Content-Type`.
- Return all field errors at once in `errors`.
- Authorization check before business logic, per resource (prevent IDOR).

## Auth and Headers

- `Authorization: Bearer <token>` over HTTPS only; never tokens in query strings.
- Scopes/roles checked per endpoint; 401 vs 403 used correctly.
- Correlation: accept/propagate `traceparent` (W3C) or `X-Request-Id`.
- Never log tokens or full PII from headers/bodies.

## Example: Create

```http
POST /v1/orders
Authorization: Bearer eyJhbGciOi...
Idempotency-Key: 7f3c2a1e-9b4d-4c1a-8e2f-0a6b5d4c3e21
Content-Type: application/json

{ "customerId": "cus_01H8", "items": [{ "sku": "SKU-42", "quantity": 2 }] }
```

```http
HTTP/1.1 201 Created
Location: /v1/orders/ord_01H9
ETag: "1"
Content-Type: application/json

{ "id": "ord_01H9", "status": "pending", "total": 59.98, "createdAt": "2026-11-15T11:33:29Z" }
```

## OpenAPI

- OpenAPI 3.1 spec is the contract; generated from code or design-first, but committed and reviewed.
- Every operation: `operationId`, summary, request/response schemas, all error responses, examples.
- Lint the spec in CI (e.g. Spectral); diff for breaking changes (e.g. oasdiff) on every PR.

## Checklist

- [ ] Paths are plural, kebab-case nouns; JSON camelCase
- [ ] Methods and status codes match the tables
- [ ] Create/charge POSTs support `Idempotency-Key`
- [ ] Every list endpoint paginated with enforced max
- [ ] Errors are RFC 9457 ProblemDetails with `traceId`, no internals
- [ ] All input validated at the boundary; authZ before logic
- [ ] Change is additive or versioned; deprecations carry `Sunset`
- [ ] OpenAPI updated with examples; lint + breaking-change diff pass
- [ ] Contract/integration tests cover success and error responses
