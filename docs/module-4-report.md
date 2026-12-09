# Relay — Module 4 Completion Report: Participant Joining & QR Codes

**Module:** Module 4 — Participant Joining and QR Flow  
**Date:** 2026-12-05  
**Primary Source of Truth:** [`docs/PRD.md`](PRD.md)  
**Status:** Complete (API & frontend integration verified against in-memory/test repository; live Supabase persistence pending `.env` credentials; awaiting approval before Module 5)

---

## 1. Module Objective

Implement the complete Participant joining workflow (manual Session code entry and QR-code/link joining), Participant identity and reconnect credential handling, and Host QR code generation/sharing for both LAN and Internet deployments.

---

## 2. Participant Joining Workflow

1. A Participant opens `/participant/join.html` directly or scans a QR code / clicks a shared link (`/participant/join.html?code=<CODE>`).
2. The frontend validates the code via `GET /api/sessions/:code`:
   - Rejects unknown codes (`404 SESSION_NOT_FOUND`) and non-active Sessions (`409 SESSION_NOT_JOINABLE`).
   - Adjusts the Display Name field dynamically (`Required` when `allowAnonymousJoining === false`, `Optional` when `true`).
3. Submitting the form sends `POST /api/sessions/:code/join` (including any existing stored `reconnectToken` for that Session code).
4. On success (`201` new join or `200` reconnect), the frontend saves `{ participantId, sessionId, code, displayName, isAnonymous, participantToken }` in `localStorage` (`relay_participant_sessions_v1`) and navigates to `/participant/live.html?code=<CODE>` (or `/participant/qa.html?code=<CODE>` when `sessionMode === 'qa_only'`).
5. On `/participant/live.html` and `/participant/qa.html`, `verifyParticipantSession` calls `GET /api/sessions/:code/me` with `Authorization: Bearer <participantToken>` to verify the Participant's identity and update `last_seen_at`.

---

## 3. REST API Endpoints Implemented

| Method | Path | Auth | Behavior |
|---|---|---|---|
| `GET` | `/api/sessions/:code` | Public | Validates Session code & active status; returns `{ session }` (no Host secrets). Dispatched cleanly alongside `GET /api/sessions/:id` (UUID / Host auth). |
| `POST` | `/api/sessions/:code/join` | Public / Reconnect token | Creates a Participant (`201`) or reconnects existing Participant (`200`, `reconnected: true`) when a valid `reconnectToken` is supplied. Rejects invalid `reconnectToken` (`401`), missing required name (`400`), closed/draft Session (`409`), or unknown code (`404`). |
| `GET` | `/api/sessions/:code/me` | `Bearer <participantToken>` | Verifies Participant membership in the Session, updates `last_seen_at`, returns `200` `{ participant, session }`. |
| `GET` | `/api/sessions/:id/qr` | `requireHostAuth` | Generates QR SVG (`qrSvg`), PNG Data URL (`qrDataUrl`), `joinUrl`, and optional `lanJoinUrl`. |

---

## 4. QR Code & Shareable Link Implementation

- **Library selected:** `qrcode` (`npm.cmd install qrcode`) — pure JavaScript, zero native binary dependencies, works offline in LAN mode, and supports both SVG and PNG Data URL output.
- **Configurable Base URL ([`server/src/utils/network.js`](../server/src/utils/network.js), [`server/src/config/env.js`](../server/src/config/env.js)):**
  - Uses `PUBLIC_BASE_URL` when set (recommended for Internet TLS deployments, e.g. `https://relay.example.com`).
  - Otherwise derives `<protocol>://<host>` from the incoming request `Host` header (automatically matching LAN IP when accessed over LAN).
  - When accessed via `localhost` / `127.0.0.1` without `PUBLIC_BASE_URL`, `resolveJoinLinks` also detects the host machine's non-internal IPv4 address (`os.networkInterfaces()`) and returns `lanJoinUrl` so phones on the same Wi-Fi can scan/open it.
- **Host UI Integration ([`client/js/components/qr-modal.js`](../client/js/components/qr-modal.js)):** Upgraded the QR modal on Live Host Dashboard and Session Builder to render the server-generated QR image and provide one-click Copy buttons for both the primary `Shareable Join Link` and `LAN Device Link`.

---

## 5. Participant Identity & Reconnect Security

- **256-bit Participant Credentials:** `POST /api/sessions/:code/join` generates a cryptographically random `participantToken` and stores only its SHA-256 hex digest (`participant_token_hash`) in `participants`.
- **No Duplicate Records on Reconnect (`FR-JN-08`):** Re-submitting with a valid `reconnectToken` matches `uq_participants_session_token` `(session_id, participant_token_hash)`, updates `last_seen_at`, and returns the existing `participant.id`.
- **Cross-Role & Cross-Session Isolation:**
  - Participant tokens are scoped strictly to a single `session_id`; using a Participant token from Session A on Session B returns `401 PARTICIPANT_TOKEN_INVALID`.
  - Using a Participant token on Host-only routes (`/api/sessions/:id/qr`, `/api/sessions/:id/settings`) is rejected with `403 HOST_AUTH_INVALID`.
  - No credentials or tokens are placed in QR URLs (only `?code=<SESSION_CODE>`).

---

## 6. Database Changes

- **No new migration required:** `participants` in [`database/migrations/001_initial_schema.sql`](../database/migrations/001_initial_schema.sql) already defines `id`, `session_id` (`ON DELETE CASCADE`), `display_name`, `participant_token_hash`, `joined_at`, `last_seen_at`, and `CONSTRAINT uq_participants_session_token UNIQUE (session_id, participant_token_hash)`.
- Added [`server/src/repositories/participant.repository.js`](../server/src/repositories/participant.repository.js) with parameterized SQL queries.

---

## 7. Tests Performed & Actual Results

1. **Automated Unit & Integration Suite (`npm.cmd test` — `36/36` passed, `0` failed):**
   - **Module 4 Unit Tests (`tests/unit/participant-and-qr.test.js`, `4` passed):** `validateSessionCodeParam`, `validateJoinSessionPayload`, `resolveJoinLinks` (Internet `PUBLIC_BASE_URL` + LAN Host header), and `createQrService` (SVG + PNG Data URL generation).
   - **Module 4 Integration Tests (`tests/integration/participant.api.test.js`, `3` passed):** multiple Participants joining the same Session (named + anonymous), reconnect without duplicate records, `/me` verification, rejection of invalid code (`404`), draft/closed Session (`409`), missing required display name (`400`), invalid reconnect token (`401`), and Host-only QR endpoint authorization (`403` for Participant token, `200` for Host token).
   - **Modules 2 & 3 Regression Tests (`29` passed):** All existing health, config, CORS, static serving, and Host Session tests continued to pass.
2. **Static Frontend Verification (`verify_static.mjs`):**
   - Verified `8` HTML pages, `22` local links/assets, `23` ES modules (`node --check` + import graph), `0` errors.
3. **Not Yet Tested Against Live Supabase:**
   - Live PostgreSQL persistence via `participant.repository.js` awaits a `.env` file with Supabase `DATABASE_URL` and `npm.cmd run db:migrate`.

---

## 8. Known Issues & Remaining Work

- **Live Supabase DB test pending:** Configure `.env` with Supabase `DATABASE_URL` and run `npm.cmd run db:migrate` to test Participant inserts/reconnects against live PostgreSQL.
- **Modules 5–8:** The WebSocket networking engine (`ws`, Module 5), live Polls (Module 6), live Q&A (Module 7), and Results/CSV export (Module 8) remain for subsequent modules.
