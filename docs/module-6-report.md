# Relay — Module 6 Completion Report: Live Polling System

**Module:** Module 6 — Live Poll System  
**Date:** 2026-12-05  
**Primary Source of Truth:** [`docs/PRD.md`](PRD.md)  
**Status:** Complete (all 44 unit, REST, and multi-client WebSocket tests passing; live Supabase persistence pending `.env` credentials; awaiting approval before Module 7)

---

## 1. Module Objective

Implement end-to-end MCQ Poll creation, editing, live launch, Participant answer submission, server-authoritative result calculation & visibility control, Poll closing, and correct-answer reveal over REST + the existing `ws` WebSocket networking engine.

---

## 2. Poll Creation, Lifecycle & Response Rules

- **Creation & Editing:** Hosts create MCQ Polls (`2–6` options, optional `responseTimerSeconds`, optional `correctAnswerEnabled` + `correctOptionIndex`, `anonymousResponses`). Polls can be edited only while in `draft` status (`409 POLL_NOT_EDITABLE` once published).
- **State Transitions:** `draft` → `published` → `closed`. Launching a new Poll automatically closes any previously `published` Poll in the same Session so one Poll is active at a time. Optional `responseTimerSeconds` schedules automatic closure when expired.
- **One Response Per Participant Per Poll (PRD §9.5):** Enforced transactionally in [`poll.repository.js`](../server/src/repositories/poll.repository.js) (`uq_poll_responses_poll_participant` `(poll_id, participant_id)`). Duplicate submissions are rejected with `ALREADY_SUBMITTED`. *(Per PRD §9.5, response-changing remains disabled in v1 unless explicitly approved for a future migration.)*

---

## 3. REST APIs Implemented

All Poll management routes require valid Host authorization (`requireHostAuth`):

| Method | Path | Behavior |
|---|---|---|
| `GET` | `/api/sessions/:id/polls` | List all Polls for the Session with options and server-calculated response counts |
| `POST` | `/api/sessions/:id/polls` | Create a draft MCQ Poll + options transactionally (`201`) |
| `PATCH` | `/api/sessions/:id/polls/:pollId` | Edit a `draft` Poll & replace options (`409 POLL_NOT_EDITABLE` if not draft) |
| `POST` | `/api/sessions/:id/polls/:pollId/publish` | Publish Poll (`status = 'published'`) and broadcast `POLL_PUBLISHED` |
| `POST` | `/api/sessions/:id/polls/:pollId/close` | Close Poll (`status = 'closed'`) and broadcast `POLL_CLOSED` |
| `POST` | `/api/sessions/:id/polls/:pollId/reveal` | Broadcast `POLL_CORRECT_ANSWER_REVEALED` with `correctOptionId` and results |

---

## 4. WebSocket Events Added

Extended [`server/src/sockets/protocol.js`](../server/src/sockets/protocol.js) and [`server/src/sockets/wsServer.js`](../server/src/sockets/wsServer.js) using the existing `ConnectionManager`:

| Event | Direction | Purpose |
|---|---|---|
| `POLL_PUBLISHED` | Server → Session | Delivers active Poll (Participants receive `sanitizePollForParticipant` without `correctOptionId`) |
| `POLL_SUBMIT_RESPONSE` | Participant → Server | Submits `{ pollId, optionId }` with `requestId` correlation |
| `POLL_RESPONSE_RECORDED` | Server → Submitter | Confirms accepted vote alongside `ACK` |
| `POLL_RESULTS_UPDATED` | Server → Host (+ Participants if `showResultsAutomatically`) | Broadcasts authoritative `{ pollId, responseCount, results }` |
| `POLL_CLOSED` | Server → Session | Notifies Poll closure and prevents further submissions |
| `POLL_CORRECT_ANSWER_REVEALED` | Server → Session | Reveals `correctOptionId` and final results |

`SESSION_STATE` on join/reconnect now includes `activePoll` (redacted for Participants) and `myResponseOptionId` so reconnecting Participants immediately see their submitted state.

---

## 5. Result Calculation, Security & Database

- **Authoritative Server Aggregation:** `poll.repository.js` computes `totalResponses`, per-option `count`, and `percentage` (`Math.round((count / total) * 100)`) directly from `poll_responses` inside the transactional write path.
- **Correct-Answer Protection:** `sanitizePollForParticipant()` strips `correctOptionId` from all Participant-bound `POLL_PUBLISHED` and `SESSION_STATE` payloads until the Host triggers `reveal`.
- **Database Changes:** No new SQL migration required; [`001_initial_schema.sql`](../database/migrations/001_initial_schema.sql) already defines `polls`, `poll_options`, `poll_responses`, deferred `fk_polls_correct_option`, and `uq_poll_responses_poll_participant`.

---

## 6. Frontend Integration

- Created [`client/js/api/polls.api.js`](../client/js/api/polls.api.js) and updated [`poll-widgets.js`](../client/js/components/poll-widgets.js) and [`ws-client.js`](../client/js/realtime/ws-client.js).
- **Builder ([`builder.html`](../client/host/builder.html), [`builder.js`](../client/js/pages/builder.js)):** Wired `Save Poll` / `Update Poll` to `POST`/`PATCH` Poll endpoints and hydrated persisted Polls on edit.
- **Live Host Dashboard ([`live-host.js`](../client/js/pages/live-host.js)):** Wired `Publish Poll`, `Close Poll`, `Reveal Correct Answer`, `Next Question`, and live `POLL_RESULTS_UPDATED` / `POLL_CLOSED` bar chart updates.
- **Student Live Participation ([`student-live.js`](../client/js/pages/student-live.js)):** Hydrates from `SESSION_STATE`, submits votes via `POLL_SUBMIT_RESPONSE` (`ACK`-confirmed), respects `showResultsAutomatically`, and reacts live to `POLL_PUBLISHED`, `POLL_RESULTS_UPDATED`, `POLL_CLOSED`, and `POLL_CORRECT_ANSWER_REVEALED`.

---

## 7. Tests Performed & Actual Results

- **`npm.cmd test`: `44/44` passed, `0` failed:**
  - **Module 6 Unit Tests ([`tests/unit/poll.test.js`](../tests/unit/poll.test.js), `3` passed):** `validateCreatePollPayload`, `validateUpdatePollPayload`, `validateSubmitResponsePayload`, and `sanitizePollForParticipant`.
  - **Module 6 End-to-End Poll + Multi-Client WS Test ([`tests/websocket/poll.live.test.js`](../tests/websocket/poll.live.test.js), `1` full lifecycle suite passed):** Create & edit draft Poll, reject invalid Poll (`400`), block Participant create (`403`), publish Poll (`POLL_PUBLISHED` without `correctOptionId` to Session A only, `0` leaks to Session B), block editing published Poll (`409`), `5` concurrent Participants submitting simultaneous votes (`POLL_RESULTS_UPDATED` `responseCount === 5`, `80%`/`20%`), `showResultsAutomatically: false` visibility enforcement, duplicate vote rejection (`ALREADY_SUBMITTED`), reconnect `myResponseOptionId` sync, close Poll + reject late vote (`POLL_CLOSED`), and `POLL_CORRECT_ANSWER_REVEALED`.
  - **Modules 2–5 Regression Tests (`40` passed):** All existing unit, REST, and WebSocket tests continued to pass.
- **Static Frontend Check (`verify_static.mjs`):** `8` HTML pages, `22` local links/assets, `25` ES modules (`node --check` + imports), `0` errors.

---

## 8. Known Issues & Remaining Work

- **Live Supabase PostgreSQL persistence** awaits `.env` `DATABASE_URL` + `npm.cmd run db:migrate`.
- **Modules 7–8:** Live Q&A & moderation (`Module 7`) and Results Analytics & CSV Export (`Module 8`) remain.
