# HanLearn API

REST API for HanLearn, written in Rust with [Axum](https://github.com/tokio-rs/axum),
[SQLx](https://github.com/launchbadge/sqlx) and PostgreSQL 16.

The HTTP contract (routes, JSON shapes, status codes, messages) is the same as the
former Express/Prisma API, so `apps/web` works without changes, and the API runs
against an existing database created by `prisma db push`.

## Quick start

Requirements: Rust 1.85+ (`rustup`), PostgreSQL 16 (for example `docker compose up -d postgres`).

```bash
cd apps/api
cp .env.example .env               # Windows PowerShell: Copy-Item .env.example .env
cargo run --bin hanlearn-seed      # migrations + demo data
cargo run                          # http://localhost:5000/health
```

From the repository root, `npm run dev` starts this API together with the web app.

## Commands

| Command | Purpose |
| --- | --- |
| `cargo run` | Run pending migrations, then serve on `PORT` |
| `cargo run --bin hanlearn-seed` | Run migrations and load demo/reference data (idempotent) |
| `cargo run --bin hanlearn-seed -- --migrate-only` | Only run migrations |
| `cargo test` | Unit tests and HTTP tests |
| `TEST_DATABASE_URL=… cargo test` | Also run the tests that need a seeded database |
| `cargo clippy --all-targets -- -D warnings` | Lint |
| `cargo fmt` | Format (settings in `rustfmt.toml`) |
| `cargo build --release` | Optimized binaries in `target/release/` |

## Directory structure

```text
apps/api/
├── Cargo.toml              crate manifest: one library, two binaries
├── Cargo.lock
├── Dockerfile              multi-stage build → slim Debian image
├── rustfmt.toml
├── .env.example
├── migrations/             SQL migrations (sqlx), embedded in the binaries
├── data/                   vocabulary decks used by the seed (JSON)
├── tests/
│   └── api.rs              HTTP tests against the full router
└── src/
    ├── main.rs             binary `hanlearn-api`: config, pool, migrations, server
    ├── lib.rs              library root, module map
    ├── bin/seed.rs         binary `hanlearn-seed`
    ├── app/                application assembly
    │   ├── mod.rs          router + middleware stack (security headers, CORS, rate limit, tracing)
    │   ├── config.rs       environment variables
    │   ├── state.rs        AppState shared by handlers (pool + config)
    │   └── db.rs           connection pool, Prisma-style URL support, migrator
    ├── http/               HTTP plumbing shared by all handlers
    │   ├── error.rs        AppError → JSON error response
    │   ├── response.rs     { success, message, data } envelope, pagination
    │   ├── extract.rs      JsonBody / QueryParams extractors
    │   └── validation.rs   input validator (Zod-compatible error shape)
    ├── routes/             URL layout, one file per area
    ├── handlers/           HTTP layer: read request, validate, call service, wrap result
    ├── services/           business rules and SQL, one file per area
    ├── dto/                request inputs and response shapes
    ├── models/             database rows (one struct per table) and enums
    ├── middleware/         auth (CurrentUser, MaybeUser, require_admin), rate limit, security headers
    ├── seed/               demo and reference data
    └── utils/              ids, JWT and refresh tokens, passwords, time, text helpers, macros
```

A request flows `routes → middleware → handlers → services → PostgreSQL`, and the
result flows back as a `dto` wrapped in `http::response::ApiResponse`. Handlers stay thin;
rules such as "a course needs a cover image before it is published" live in `services`.
The areas are the same in `routes`, `handlers`, `services` and `dto`:
`auth`, `course`, `learning` (with `skill`), `media` and `admin`.

## Endpoints

All routes are under `/api/v1` except `GET /health`.

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`; `GET /auth/me` |
| Courses | `GET /courses`, `/courses/{slug}`, `/courses/lessons/{id}`; `POST /courses/lessons/{id}/complete` |
| Learning | `GET /dashboard`, `/vocabularies`, `/reviews/due`, `/statistics`, `/leaderboard`, `/skills/{type}`, `/characters`, `/radicals`, `/grammar`, `/hsk`; `POST /reviews/{id}` |
| Media | `POST /media/upload` (admin); `GET /media/files/{name}` |
| Admin | `/admin/summary`, `/users`, `/courses`, `/modules`, `/lessons`, `/content-blocks`, `/hsk`, `/notifications` (admin role) |

Every response uses `{ "success": true, "message": "...", "data": ... }`, or
`{ "success": false, "message": "...", "errors"?: { "formErrors": [], "fieldErrors": {} } }`
for errors (422 for invalid input).

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_ENV` (or `NODE_ENV`) | `development` | `production` marks the refresh cookie `Secure` |
| `PORT` | `5000` | HTTP port |
| `DATABASE_URL` | local PostgreSQL | Connection URL; `?schema=` is honoured |
| `JWT_ACCESS_SECRET` | dev placeholder | HS256 signing secret, at least 16 characters |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access-token lifetime (`15m`, `1h`, `3600`…) |
| `JWT_REFRESH_EXPIRES_IN` | `30d` | Refresh-token and cookie lifetime |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin |
| `UPLOAD_DIR` | `./uploads` | Where uploaded media is stored |
| `RUST_LOG` | `info,sqlx=warn` | Log filter |

## Database and migrations

The schema lives in `migrations/` and is applied automatically on start. The
baseline migration reproduces the former Prisma schema exactly (quoted
PascalCase tables, camelCase columns) and is idempotent, so on a database that
Prisma already created it only records itself. Add schema changes as new,
reviewed files: `migrations/<timestamp>_<name>.sql`.
