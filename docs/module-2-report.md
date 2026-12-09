# Relay — Module 2 Completion Report: Backend Foundation & Supabase PostgreSQL

**Module:** Module 2 — Backend Foundation and Supabase PostgreSQL  
**Date:** 2026-12-05  
**Primary Source of Truth:** [`docs/PRD.md`](PRD.md)  
**Status:** Complete (live Supabase database verification pending user `.env` credentials; awaiting approval before Module 3)

---

## 1. Backend Architecture

The backend is implemented as a modular **Node.js + Express** server using native ES Modules (`"type": "module"`), structured with clear separation of concerns:

- **Configuration (`server/src/config/`):** Environment parsing/validation (`dotenv`) and `pg.Pool` management with TLS support for Supabase PostgreSQL.
- **Middleware (`server/src/middleware/`):** `helmet` security headers, environment-driven `cors`, structured request logging, query parameter validation, 404 handling, and centralized error handling.
- **Routes → Controllers → Services → Repositories:** Thin Express routers and controllers delegate business logic to services and parameterized SQL queries to repositories.
- **HTTP Server (`server/src/server.js`):** Explicitly wraps `createApp()` in `http.createServer(app)` so the `ws` WebSocketServer can attach cleanly to the same HTTP server in Module 5, and handles `SIGINT`/`SIGTERM` graceful shutdown with `pool.end()`.
- **Static Frontend Integration:** Express mounts `/api/*` first (with `/api/*` 404 isolation) and serves the unmodified Module 1 `client/` directory statically.

---

## 2. Project Structure

```text
Relay/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── client/                              # Preserved unmodified from Module 1
├── database/
│   ├── migrations/
│   │   └── 001_initial_schema.sql       # 7 PRD tables, FKs, constraints, indexes
│   ├── seeds/
│   │   └── seed_dev.js                  # Idempotent dev seed script
│   ├── migrate.js                       # Transactional migration runner (schema_migrations)
│   └── test-connection.js               # Standalone Supabase/PostgreSQL TLS check
├── server/
│   └── src/
│       ├── config/
│       │   ├── env.js
│       │   └── database.js
│       ├── controllers/
│       │   └── health.controller.js
│       ├── middleware/
│       │   ├── errorHandler.js
│       │   ├── notFound.js
│       │   ├── requestLogger.js
│       │   ├── security.js
│       │   └── validate.js
│       ├── repositories/
│       │   └── health.repository.js
│       ├── routes/
│       │   ├── health.routes.js
│       │   └── index.js
│       ├── services/
│       │   └── health.service.js
│       ├── utils/
│       │   ├── appError.js
│       │   └── logger.js
│       ├── app.js
│       └── server.js
└── tests/
    ├── unit/
    │   └── env-and-db.test.js
    └── integration/
        └── health.api.test.js
```

---

## 3. Dependencies Installed

Installed via `npm.cmd install` (`86` packages audited, `0` vulnerabilities):

| Package | Version | Purpose |
|---|---|---|
| `express` | `^4.21.2` | HTTP framework & static `client/` serving |
| `pg` | `^8.13.3` | PostgreSQL connection pool & parameterized queries |
| `dotenv` | `^16.4.7` | `.env` configuration loading |
| `cors` | `^2.8.5` | LAN & production origin access control |
| `helmet` | `^8.0.0` | HTTP security headers & CSP |

No WebSocket (`ws`), Socket.IO, or Supabase Realtime packages were installed in Module 2.

---

## 4. Environment Variables & Supabase Connection Setup

Template provided in [`.env.example`](../.env.example); `.env` and `.env.*` are excluded from Git in [`.gitignore`](../.gitignore).

| Variable | Default / Required | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | Runtime mode (`development` / `test` / `production`) |
| `HOST` | `0.0.0.0` | Interface to bind (`0.0.0.0` supports LAN + localhost) |
| `PORT` | `3000` | HTTP server port |
| `CORS_ORIGINS` | `""` | Comma-separated allowed origins (required for cross-origin in production) |
| `DATABASE_URL` | Optional (Option A) | Supabase PostgreSQL URI (pooler port `6543` or direct `5432`) |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Optional (Option B) | Discrete PostgreSQL parameters if `DATABASE_URL` is omitted |
| `PGSSLMODE` | `require` | Enables TLS for Supabase hosted PostgreSQL (`disable` for local non-TLS only) |
| `PGSSL_REJECT_UNAUTHORIZED` | `false` | Set `true` with `PGSSL_CA_PATH` for strict CA verification |
| `PGSSL_CA_PATH` | `""` | Optional path to Supabase root CA `.crt`/`.pem` |
| `PGPOOL_MAX`, `PGPOOL_IDLE_TIMEOUT_MS`, `PGPOOL_CONN_TIMEOUT_MS` | `10` / `30000` / `5000` | `pg.Pool` tuning |

### How to Connect Supabase PostgreSQL
1. Copy `.env.example` to `.env`.
2. In your Supabase project (`Project Settings → Database`), copy the **Connection string** (Session or Transaction Pooler URI) and set `DATABASE_URL` in `.env` with your database password.
3. Keep `PGSSLMODE=require`.
4. Run:
   - `npm.cmd run db:test` — verifies TLS database connectivity (`SELECT NOW()`).
   - `npm.cmd run db:migrate` — applies [`database/migrations/001_initial_schema.sql`](../database/migrations/001_initial_schema.sql).
   - `npm.cmd run db:seed` — optionally inserts sample dev data (`CS-4029`).

---

## 5. Database Schema & Migrations

[`database/migrations/001_initial_schema.sql`](../database/migrations/001_initial_schema.sql) implements the exact 7 tables from [`docs/PRD.md`](PRD.md) Section 9:
1. `sessions` — `id` (UUID PK), `code` (`UNIQUE`), `title`, `description`, `host_token_hash`, `session_mode` (`polls_and_qa` | `polls_only` | `qa_only`), `allow_anonymous_joining`, `show_results_automatically`, `status` (`draft` | `active` | `closed` | `completed`), timestamps.
2. `participants` — `id`, `session_id` (FK `ON DELETE CASCADE`), `display_name`, `participant_token_hash`, `joined_at`, `last_seen_at`, `UNIQUE (session_id, participant_token_hash)`.
3. `polls` — `id`, `session_id` (FK `ON DELETE CASCADE`), `question_text`, `status` (`draft` | `published` | `closed`), `correct_answer_enabled`, `correct_option_id` (deferred FK to `poll_options`), `response_timer_seconds`, `anonymous_responses`, timestamps.
4. `poll_options` — `id`, `poll_id` (FK `ON DELETE CASCADE`), `option_text`, `display_order`, `UNIQUE (poll_id, display_order)`.
5. `poll_responses` — `id`, `poll_id`, `participant_id`, `option_id` (all `ON DELETE CASCADE`), `submitted_at`, `UNIQUE (poll_id, participant_id)`.
6. `qa_questions` — `id`, `session_id` (`ON DELETE CASCADE`), `participant_id` (`ON DELETE SET NULL`), `question_text`, `is_anonymous`, `status` (`pending` | `published` | `answered` | `deleted`), `is_pinned`, `answer_text`, `created_at`, `answered_at`.
7. `qa_votes` — `id`, `question_id`, `participant_id` (`ON DELETE CASCADE`), `created_at`, `UNIQUE (question_id, participant_id)`.

### Schema Decisions Requiring Approval Before Modules 3, 6 & 7
Per Module 2 rules, documented PRD ambiguities were **not** silently added to `001_initial_schema.sql`. When approved, they can be added cleanly via `002_*.sql`:
- `sessions.qa_moderation_required`, `sessions.allow_qa_voting`, `sessions.qa_prompt` (for Stitch Builder Open-Ended Q&A settings).
- `sessions.host_name` (if Participant headers display Host name).
- `polls.display_order` (for multi-Poll queues in Builder & Live Host).
- `polls.allow_response_change` (if `Change Answer` is enabled vs strict one-response `uq_poll_responses_poll_participant`).

---

## 6. REST API Endpoints Implemented

| Method | Path | Behavior |
|---|---|---|
| `GET` | `/api/health` | Returns `200` with `{ status: "ok", service: "relay-api", environment, uptimeSeconds, timestamp }` (`?verbose=true\|false` validated; invalid query params return `400 VALIDATION_ERROR`). |
| `GET` | `/api/health/db` | Returns `200` when PostgreSQL responds; returns `503` (`DATABASE_NOT_CONFIGURED` or `DATABASE_UNAVAILABLE`) when DB env is missing or unreachable, without exposing credentials. |
| `*` | `/api/*` (unmatched) | Returns `404` `{ error: { code: "NOT_FOUND", message } }`. |

---

## 7. Tests Performed & Actual Results

1. **Automated Unit & Integration Suite (`npm.cmd test` — `16/16` passed, `0` failed):**
   - **Unit tests (`tests/unit/env-and-db.test.js`, `7` passed):** missing DB env handling, invalid `PORT`/`PGPOOL_MAX` validation, `DATABASE_URL` & `CORS_ORIGINS` parsing, TLS `ssl` options (`require` vs `disable`), `pg.Pool` config builder, logger secret/URI password redaction, and `001_initial_schema.sql` table/constraint verification.
   - **Integration tests (`tests/integration/health.api.test.js`, `9` passed):** `GET /api/health` (`200`), `?verbose=true` secret-free check, invalid query `400 VALIDATION_ERROR`, `GET /api/health/db` unconfigured `503 DATABASE_NOT_CONFIGURED`, mocked healthy DB `200`, failing DB `503 DATABASE_UNAVAILABLE` with secret redaction, `/api/*` `404 NOT_FOUND`, static serving of all `8` Module 1 HTML pages + CSS/SVG (`200`), and production CORS allow/deny (`403` vs `200`).
2. **CLI Startup & Missing-Env Checks:**
   - `node server/src/server.js` (`PORT=3100`): logged `Relay server listening` (`databaseConfigured: false`) and shut down cleanly on `SIGINT` (exit `0`).
   - `npm.cmd run db:test` and `npm.cmd run db:migrate` without `.env`: exited cleanly with exit code `1` and structured secret-free error logs.
3. **Not Yet Tested (Blocked on Credentials):**
   - **Live Supabase PostgreSQL connection, migration execution (`db:migrate`), and seed execution (`db:seed`)** could not be run against a live Supabase database because no `.env` / Supabase credentials exist in the workspace yet.

---

## 8. Known Issues & Remaining Work

- **Live Supabase verification pending:** Supply `DATABASE_URL` in `.env` and run `npm.cmd run db:test`, `npm.cmd run db:migrate`, and `npm.cmd run db:seed` to verify against your Supabase instance.
- **Session, Participant, Poll, Q&A, Analytics APIs & `ws` WebSockets:** Deferred to Modules 3–8 per roadmap.
