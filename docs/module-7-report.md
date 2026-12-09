# Relay — Module 7 Completion Report: Live Q&A System

## 1. Summary

Module 7 implements the real-time Question & Answer (Q&A) system for Relay across PostgreSQL, REST APIs, the existing `ws` WebSocket networking engine, and the Vanilla JS frontend (`live-host.js` and `student-qa.js`).

## 2. Implemented Artifacts

### Database
- [002_session_qa_moderation.sql](file:///c:/Users/Alsaba/Pictures/Relay/database/migrations/002_session_qa_moderation.sql): Additive migration adding `qa_moderation_required BOOLEAN NOT NULL DEFAULT FALSE` to `sessions`.

### Backend
- [qa.validator.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/validators/qa.validator.js): Validates question submission (`3..280` chars, `isAnonymous`), upvote payloads (UUID `questionId`), and host moderation payloads (`status`, `isPinned`, `answerText`).
- [qa.repository.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/repositories/qa.repository.js): PostgreSQL persistence for `qa_questions` and `qa_votes`, including transactional one-vote-per-participant upvoting (`recordQaVoteTransactional` with `23505` unique constraint handling).
- [qa.service.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/services/qa.service.js): Business logic for Q&A snapshot retrieval, participant question submission (with `pending` vs `published` moderation routing), upvoting, and host moderation (`approve`, `pin`/`unpin`, `mark answered`, `answerText`, `delete`), emitting real-time events via `wsServer`.
- [qa.controller.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/controllers/qa.controller.js) & [qa.routes.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/routes/qa.routes.js):
  - `GET /api/sessions/:id/questions` (Host-protected)
  - `PATCH /api/sessions/:id/questions/:questionId` (Host-protected)
  - `GET /api/sessions/code/:code/questions` (Participant-accessible, published/answered only)
- [protocol.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/sockets/protocol.js) & [wsServer.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/sockets/wsServer.js): Added `QA_SUBMIT_QUESTION`, `QA_QUESTION_PENDING`, `QA_QUESTION_PUBLISHED`, `QA_VOTE`, `QA_VOTE_UPDATED`, `QA_QUESTION_UPDATED`, `QA_QUESTION_DELETED`, and `qaQuestions` in `SESSION_STATE`.
- Wired `qaService` into [index.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/routes/index.js), [app.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/app.js), and [server.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/server.js).

### Frontend
- [qa.api.js](file:///c:/Users/Alsaba/Pictures/Relay/client/js/api/qa.api.js): REST client for Host Q&A listing/moderation and Participant Q&A listing.
- [ws-client.js](file:///c:/Users/Alsaba/Pictures/Relay/client/js/realtime/ws-client.js): Added `QA_*` `WS_EVENTS` constants.
- [live-host.js](file:///c:/Users/Alsaba/Pictures/Relay/client/js/pages/live-host.js): Hydrates Host Q&A feed, handles real-time `QA_*` WebSocket events, and persists moderation actions (`approve`, `mark-answered`, `toggle-pin`, `delete`, `add-answer`).
- [student-qa.js](file:///c:/Users/Alsaba/Pictures/Relay/client/js/pages/student-qa.js): Hydrates Participant Q&A board, submits questions via `QA_SUBMIT_QUESTION`, upvotes via `QA_VOTE`, and updates live on `QA_*` WebSocket events.

### Tests
- [qa.test.js](file:///c:/Users/Alsaba/Pictures/Relay/tests/unit/qa.test.js): Unit tests for Q&A validators, moderation queue, and one-vote-per-participant enforcement.
- [qa.live.test.js](file:///c:/Users/Alsaba/Pictures/Relay/tests/websocket/qa.live.test.js): Live WebSocket integration test for question submission and upvote broadcasting.

## 3. Verification
- `npm.cmd test`: **47/47** tests passing (`0` failures).
