# ADR 0002 — Input safety & basic hardening

Status: Accepted · Scope: Phase 1 (Go backend), revisited in Stage 6

Record of how the backend defends against SQL injection and other basic web
vulnerabilities, so reviewers can see the "why" and where the boundaries are.

## SQL injection

**All database access goes through sqlc-generated, parameterised queries over
pgx.** SQL text lives in `queries/*.sql` and is compiled to typed Go in
`internal/store`; every value is bound as a query parameter (`$1`, `$2`, …), never
concatenated into the statement. There is no `fmt.Sprintf`-built SQL, no string
concatenation into `db.Query`, and generated files are never hand-edited. This
makes classic SQL injection structurally impossible: user input can only ever be
a *value*, not part of the query text. The one `fmt.Sprintf` in the codebase
(`internal/email`) formats an email header, not SQL.

Dynamic-feeling features are still parameterised:
- Blood-type compatibility is resolved in Go and passed as a `text[]` parameter
  (`@compatible_types`), not spliced into the SQL.
- Pagination `limit`/`offset` are parsed to integers (`parsePagination`, clamped
  to a max page size) and bound as parameters.

## Other basic hardening

- **Request body size limit** — every JSON body is wrapped in
  `http.MaxBytesReader` (1 MiB, `internal/http/validate.go`), so a client can't
  exhaust memory with an oversized payload.
- **Request timeout** — a 30s server-side timeout caps slow/hung requests.
- **Security response headers** — `secureHeaders` middleware sets
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and
  `Referrer-Policy: no-referrer`. The API serves JSON only.
- **Server-side validation** — all input is validated in handlers (types,
  ranges, enums, future-dated times) before it reaches the store; errors are
  returned as structured JSON.
- **AuthZ in the backend** — JWT auth + role/clinic-membership checks gate every
  non-public route; clients are never trusted for access control.
- **Secrets** — configuration (DB URL, SMTP, OAuth, JWT secret) comes from the
  process environment; `.env` is gitignored and only `.env.example` is committed.
- **Password storage** — Argon2id (`internal/auth`).
- **Transport & CSP** — HTTPS termination and a Content-Security-Policy for the
  web client are handled at the nginx layer in `deploy/`.

## Not implemented (known gaps / future work)

- **Rate limiting / brute-force throttling is NOT implemented.** There is no
  per-IP, per-account, or per-device request limiter on any endpoint (including
  login). For the course prototype this is accepted; a production deployment
  should add login throttling (e.g. per-IP + per-account) and general API rate
  limiting, most simply at nginx or via a Chi `httprate` middleware.
