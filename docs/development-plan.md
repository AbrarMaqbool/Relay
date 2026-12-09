# Relay — Development Plan (Module 0)

**Primary source of truth:** [`docs/PRD.md`](PRD.md) (Sections 8, 10, 11, 12, 13, 14, and 15)  
**Verified UI reference:** [`docs/ui-reference-analysis.md`](ui-reference-analysis.md) (`reference/stitch_ui/stitch_relay_classroom_interaction_platform/`). All 8 `code.html` screens and `relay_design_system.md` are inspected and preserved untouched. Remaining UI-vs-PRD questions are logged in [`docs/repository-audit.md`](repository-audit.md) §6.2 for review before Module 1.

---

## 1. Recommended Project Folder Structure

Based on [`docs/PRD.md`](PRD.md) Section 8.6 and adapted cleanly for HTML/CSS/Vanilla JS + Node.js/Express/`ws` + PostgreSQL (`pg`):

```text
Relay/
├── client/
│   ├── assets/                     # Icons, logos, illustrations extracted/aligned with Stitch UI
│   ├── css/
│   │   ├── tokens.css              # Design tokens from relay_design_system.md (colors, fonts, spacing, radii)
│   │   ├── base.css                # Typography, resets, focus rings, reduced-motion, utilities
│   │   ├── components.css          # Shared UI primitives (buttons, cards, badges, inputs, modals, tables)
│   │   └── pages/                  # Page-specific layout/responsive stylesheets
│   ├── js/
│   │   ├── api/                    # Fetch wrappers for REST endpoints + Host/Participant auth headers
│   │   ├── components/             # Reusable DOM builders (PollCard, QACard, Sidebar, Toast, QRModal)
│   │   ├── pages/                  # Per-page controllers (one module per screen)
│   │   ├── realtime/               # Native WebSocket client, requestId tracker, heartbeat & backoff reconnect
│   │   └── utils/                  # Formatting, validation, storage helpers, DOM escaping
│   ├── index.html                  # Screen 1: Landing Page (/)
│   ├── host/
│   │   ├── index.html              # Screen 2: Host Dashboard (/host)
│   │   ├── builder.html            # Screen 3: Create Session & Poll Builder (/host/sessions/new)
│   │   ├── live.html               # Screen 4: Live Host Dashboard (/host/sessions/:id/live)
│   │   └── results.html            # Screen 8: Session Results & Analytics (/host/sessions/:id/results)
│   └── participant/
│       ├── join.html               # Screen 5: Student Join (/join)
│       ├── live.html               # Screen 6: Student Live Participation (/session/:code)
│       └── qa.html                 # Screen 7: Live Student Q&A (/session/:code/qa)
├── server/
│   └── src/
│       ├── config/                 # Env parsing, LAN/Internet URL config, PostgreSQL pool (pg + TLS)
│       ├── controllers/            # HTTP request/response orchestration
│       ├── middleware/             # Host/Participant auth, validation, rate limiting, error handling
│       ├── routes/                 # Express REST routes (/api/*) & clean page route serving
│       ├── services/               # Business rules (Session lifecycle, Poll state, Q&A moderation, CSV export)
│       ├── repositories/           # Parameterized SQL queries & transactions against PostgreSQL
│       ├── sockets/                # ws server, ConnectionManager, protocol constants, event handlers, heartbeat
│       ├── validators/             # Shared payload schemas for REST & WebSocket events
│       ├── utils/                  # Crypto/token hashing, join-code generator, structured logger
│       ├── app.js                  # Express app factory (separating HTTP app from server startup for testing)
│       └── server.js               # HTTP + ws server bootstrap & graceful shutdown
├── database/
│   ├── migrations/                 # Sequential SQL migrations (001_initial_schema.sql, etc.)
│   ├── seeds/                      # Safe development seed scripts
│   └── migrate.js                  # Migration runner script
├── tests/
│   ├── unit/                       # Pure logic tests (codes, validators, aggregations, CSV, state transitions)
│   ├── integration/                # HTTP API + DB integration tests
│   ├── websocket/                  # Multi-client ws tests (auth, isolation, ACK/ERROR, reconnect, heartbeat)
│   └── load/                       # Concurrent client scripts (5, 10, 25, 50+ clients) for Module 9
├── docs/
│   ├── PRD.md                      # Primary requirements document
│   ├── repository-audit.md         # Module 0 audit
│   ├── screen-route-mapping.md     # Module 0 screen-to-route map
│   ├── development-plan.md         # Module 0 development plan
│   ├── ARCHITECTURE.md             # Module 2/5 architecture & boundaries
│   ├── DATABASE.md                 # Module 2 schema, ERD & migrations
│   ├── API.md                      # Module 2–8 REST API contract
│   ├── WEBSOCKET_PROTOCOL.md       # Module 5–7 WebSocket envelope & event schemas
│   ├── TESTING.md                  # Test plan & execution results
│   ├── NETWORK_EXPERIMENTS.md      # Module 9 Wireshark captures & latency/concurrency data
│   └── DECISIONS.md                # Architecture/PRD clarification decisions
├── .env.example                    # Safe template for PORT, HOST, DATABASE_URL, CORS_ORIGIN, etc.
├── .gitignore                      # Excludes node_modules, .env, logs, captures with secrets
├── package.json                    # Scripts, Express, ws, pg, QR library, test dependencies
└── README.md                       # Setup, LAN/Internet run instructions, project overview
```

*Note:* The original Stitch UI package is preserved read-only inside `reference/stitch_ui/stitch_relay_classroom_interaction_platform/` and is never modified or loaded directly into production bundles.

---

## 2. Module Dependency Graph

Per [`docs/PRD.md`](PRD.md) Section 13:

```text
Module 0: Requirements & Repository Inspection  [CURRENT]
   │  (Gate: Inspect Stitch UI files & resolve open PRD questions)
   ├──────────────────────────────┐
   v                              v
Module 1: Frontend Foundation   Module 2: Backend Foundation & Supabase PostgreSQL
   │                              │
   └──────────────┬───────────────┘
                  v
       Module 3: Host Access & Session Management
                  │
                  v
       Module 4: Participant Joining & QR Flow
                  │
                  v
       Module 5: WebSocket Networking Engine  [CRITICAL MILESTONE]
            ┌─────┴─────┐
            v           v
   Module 6: Live    Module 7: Live
     Poll System       Q&A System
            └─────┬─────┘
                  v
       Module 8: Results, Analytics & CSV Export
                  │
                  v
       Module 9: LAN/Internet Deployment & Network Testing
                  │
                  v
       Module 10: Final QA, Documentation & Demonstration
```

---

## 3. Proposed Implementation Sequence

Each module ends with working code, executed tests, updated documentation, and a formal completion report (PRD §15.2) before advancing.

| Phase | Scope & Key Deliverables | Gate / Exit Criteria |
|---|---|---|
| **Pre-Module 1** | Inspect Stitch UI (`relay_design_system.md` + 8 `code.html` files) **[DONE]**; review & resolve the 8 PRD/UI clarification items in `docs/repository-audit.md` §6.2. | Confirmed UI-vs-PRD resolutions logged in `docs/DECISIONS.md`; approved to start Module 1. |
| **Module 1** | Create baseline `.gitignore`, `client/` structure, convert Stitch `tailwind-config` tokens & utility classes into self-contained local CSS (`tokens.css`, `base.css`, `components.css`), extract shared JS components (Host shell, Participant header, Poll bars, Q&A cards, feedback states), and build all 8 responsive screens navigable with mock data only. | All 8 screens match Stitch reference without depending on `cdn.tailwindcss.com`, work on desktop & mobile (including mobile Host drawer on all sidebar pages), and display explicit loading/empty/error/reconnecting states. |
| **Module 2** | Initialize `package.json`, `.env.example`, Express app (`server/src/app.js`), `pg` pool over TLS to Supabase, SQL migrations, seed script, and `GET /api/health`. | Server boots from documented commands; schema builds cleanly from empty DB; secrets stay server-side. |
| **Module 3** | Session creation, unique code generator, `host_token_hash` auth middleware, draft/active/completed transitions, Host dashboard & builder wired to REST API. | Host creates/updates/publishes Sessions; unauthorized access rejected; Host dashboard loads real DB data. |
| **Module 4** | Session lookup (`GET /api/sessions/:code`), Participant join/reconnect (`POST /api/sessions/:code/join`), token issuance, QR URL generation, Join UI connected. | Manual code & QR links reach the same Session; invalid/closed Sessions fail cleanly; reconnect avoids duplicate Participant rows. |
| **Module 5** | `ws` server attached to HTTP server, socket token auth, in-memory `ConnectionManager`, session-scoped broadcasts, JSON envelope (`requestId`, `ACK`/`ERROR`), `PING`/`PONG` heartbeat, disconnect cleanup, client reconnect + `SESSION_STATE` sync, automated WS tests. | Multi-client Session isolation verified; invalid auth/payloads rejected; reconnect restores current state. **Do not start Module 6/7 until Module 5 passes.** |
| **Module 6** | Poll & option CRUD, publish/close/next controls, transactional `poll_responses`, server-side aggregate percentages, response timer expiration, correct-answer reveal, live Host & Participant Poll UI integration. | Live Polls appear without refresh; duplicate/late votes rejected; server aggregates match DB; correct answer withheld until revealed. |
| **Module 7** | Q&A submission, anonymous toggle, optional moderation queue, one-vote-per-Participant `qa_votes`, sorting (Most Popular / Newest), Host pin/answer/mark-answered/delete, live Host & Student Q&A UI integration. | Unapproved questions stay hidden when moderation is on; duplicate votes rejected; updates broadcast to Session only. |
| **Module 8** | `GET /api/sessions/:id/results`, `GET /api/sessions/:id/export` (authorized CSV export), Analytics UI wired to real data, zero-response empty states. | Totals match PostgreSQL; CSV opens cleanly; unauthorized exports blocked. |
| **Module 9** | Configure `HOST`/`PORT`/CORS/origin checks, verify LAN multi-device classroom access (`http://` + `ws://`), deploy publicly behind TLS (`https://` + `wss://`), capture Wireshark traces (TCP 3-way handshake, HTTP upgrade, WS frames), benchmark RTT & concurrency (5, 10, 25, 50 clients). | Both LAN and Internet modes work from same codebase; evidence documented in `docs/NETWORK_EXPERIMENTS.md`. |
| **Module 10** | Full E2E QA (auth isolation, reconnect, DB outage handling, responsive UI), architecture & ERD diagrams, final `README.md`, and CN demo script. | All critical flows pass; known limitations documented; ready for semester-project evaluation. |

---

## 4. Frontend / Backend Integration Approach

1. **Same-Origin Serving & Dual-Mode URLs:**
   - Express serves both the static `client/` pages and `/api/*` endpoints from one origin, with the `ws` server attached to the same Node.js HTTP server (`upgrade` handler).
   - The frontend derives the WebSocket protocol automatically (`window.location.protocol === 'https:' ? 'wss:' : 'ws:'`) and connects to the same host/port, keeping client code identical across `localhost`, LAN IP (`http://192.168.x.x:PORT` + `ws://`), and deployed TLS (`https://domain` + `wss://`).
2. **Strict Separation of Responsibilities:**
   - **HTTP REST** handles bootstrap, non-live CRUD, Session creation/settings, Participant joining/token issuance, historical Q&A fetch, results analytics, and CSV downloads.
   - **WebSockets (`ws`)** handle live presence, Poll publish/close/reveal, Poll vote submission/broadcasts, Q&A submission/moderation/upvotes, and `PING`/`PONG` heartbeat.
3. **Authoritative Server & Credential Hygiene:**
   - Host credentials (`hostToken`) and Participant reconnect credentials (`participantToken`) are generated with `crypto.randomBytes`, stored hashed (`SHA-256` or `scrypt`/`argon2`—to be finalized in `docs/DECISIONS.md`) in PostgreSQL, and sent via `Authorization: Bearer <token>` (REST) or authenticated `JOIN_SESSION` / upgrade handshake (WebSocket), avoiding tokens in query logs where possible.
   - All broadcasts use `ConnectionManager` scoped strictly by `sessionId` derived from the authenticated socket context—never from client-supplied `sessionId` or `role` fields.
4. **Reliability & Reconnect Pattern:**
   - Every mutating WebSocket command includes a client-generated `requestId`; the UI awaits `ACK` or `ERROR` before showing committed state, and the server sends `ACK` only after the PostgreSQL transaction commits.
   - On socket drop, `client/js/realtime/` retries with bounded exponential backoff + jitter and requests/receives a fresh `SESSION_STATE` snapshot upon re-authentication.

---

## 5. Testing Approach

Per [`docs/PRD.md`](PRD.md) Section 14, testing is layered across four levels:

1. **Unit Tests (`tests/unit/`):**
   - Run via Node's built-in test runner (`node --test`) to minimize tooling overhead.
   - Cover join-code formatting/uniqueness helpers, payload validators, Poll state machine transitions, aggregate percentage calculations, CSV escaping/formatting, and token hashing.
2. **API Integration Tests (`tests/integration/`):**
   - Test Express routes (`server/src/app.js`) with real/test PostgreSQL transactions: Session creation, invalid/closed code rejection, Host authorization (`401`/`403`), settings updates, results aggregation, and CSV export authorization.
3. **WebSocket Integration Tests (`tests/websocket/`):**
   - Programmatic `ws` clients verifying: valid vs invalid handshake/auth, cross-Session isolation, `requestId` `ACK`/`ERROR` envelopes, duplicate vote/response rejection, heartbeat cleanup of stale sockets, and reconnect `SESSION_STATE` recovery.
4. **Network & Load Experiments (`tests/load/` + Wireshark):**
   - Automated Node.js `ws` load clients testing 5, 10, 25, and 50 concurrent Participants (and 100 if hardware permits), recording test conditions, message counts, success/error rates, reconnect times, and RTT latency percentiles.
   - Wireshark packet captures documenting TCP 3-way handshake, HTTP `101 Switching Protocols` WebSocket upgrade, masked client-to-server frames vs unmasked server-to-client frames, and `PING`/`PONG` frames.
