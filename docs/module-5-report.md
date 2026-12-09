# Relay — Module 5 Completion Report: WebSocket Networking Engine

**Module:** Module 5 — WebSocket Networking Engine  
**Date:** 2026-12-05  
**Primary Source of Truth:** [`docs/PRD.md`](PRD.md)  
**Status:** Complete (all 40 unit, integration, and multi-client WebSocket tests passing; awaiting approval before Module 6)

---

## 1. Module Objective

Implement Relay's full-duplex WebSocket networking engine on the same HTTP server as Express using `ws` on the server and the native browser `WebSocket` API on the client, without Socket.IO or Supabase Realtime.

---

## 2. WebSocket Server Architecture

Implemented under `server/src/sockets/` and integrated into [`server/src/server.js`](../server/src/server.js):

- **[`protocol.js`](../server/src/sockets/protocol.js):** Centralized `WS_PATH` (`/ws`), limits (`16 KB` max payload, `10s` auth timeout, `30s` heartbeat interval, `30 msgs / 10s` rate limit), `WS_EVENTS`, `WS_ERROR_CODES`, and envelope builders (`createServerEvent`, `createAckEvent`, `createErrorEvent`).
- **[`validator.js`](../server/src/sockets/validator.js):** Safe payload-size & JSON parsing (`parseAndValidateEnvelope`) and runtime payload validation (`validateJoinPayload`, `validateNotificationPayload`).
- **[`connectionManager.js`](../server/src/sockets/connectionManager.js):** In-memory `sessions` (`Map<sessionId, Set<Context>>`) and `sockets` (`Map<WebSocket, Context>`) tracking, duplicate Participant socket superseding (`4001`), unique `onlineCount` computation, `broadcastToSession()` isolation, and runtime network metrics (`activeSockets`, `activeSessions`, `messagesReceived`, `messagesSent`, `errorsSent`).
- **[`wsServer.js`](../server/src/sockets/wsServer.js):** Attaches `WebSocketServer` to Express's `http.Server`, enforces auth timeout, per-socket rate limiting, Host/Participant token verification, `PING`/`PONG` heartbeat + stale socket termination, and clean `shutdown()` (`1001` close).

---

## 3. Message Protocol & Supported Event Types

**Client Command Envelope:**
```json
{ "type": "EVENT_NAME", "requestId": "req-uuid", "sessionId": "optional", "payload": {} }
```

**Server Event / ACK / Error Envelopes:**
- Event: `{ "type": "EVENT_NAME", "eventId": "evt-...", "sessionId": "uuid", "payload": {}, "timestamp": "..." }`
- ACK: `{ "type": "ACK", "requestId": "req-uuid", "sessionId": "uuid", "success": true, "payload": {}, "timestamp": "..." }`
- Error: `{ "type": "ERROR", "requestId": "req-uuid", "sessionId": "uuid|null", "code": "ERROR_CODE", "message": "...", "timestamp": "..." }`

| Event | Direction | Purpose |
|---|---|---|
| `JOIN_SESSION` | Client → Server | Authenticate Host or Participant credential and join Session |
| `JOIN_SUCCESS` | Server → Client | Confirm role, Session metadata, `onlineCount`, `hostConnected` |
| `SESSION_STATE` | Bidirectional | Send/request authoritative Session snapshot on join or reconnect |
| `SESSION_NOTIFICATION` | Host → Server → Session | Host-only session-scoped broadcast (Participants get `FORBIDDEN`) |
| `HOST_STATUS_UPDATED` | Server → Session | Notify Session when Host connects/disconnects |
| `PARTICIPANT_JOINED` / `PARTICIPANT_RECONNECTED` / `PARTICIPANT_DISCONNECTED` | Server → Session | Presence lifecycle events |
| `PARTICIPANT_COUNT_UPDATED` | Server → Session | Authoritative online Participant count update |
| `PING` / `PONG` | Bidirectional | Application-level heartbeat & RTT measurement |
| `ACK` / `ERROR` | Server → Client | Command correlation via `requestId` |

---

## 4. Authentication, Session Isolation & Reconnection

- **Authoritative Server Context:** `JOIN_SESSION` verifies Host credentials (`verifyTokenHash` against `sessions.host_token_hash`) or Participant credentials (`hashToken` against `participants.participant_token_hash`). The server derives `sessionId`, `role`, and `participantId` exclusively from the verified DB record.
- **Session Isolation:** `broadcastToSession()` delivers events strictly to authenticated sockets in `sessionsMap.get(sessionId)`.
- **Frontend Client ([`client/js/realtime/ws-client.js`](../client/js/realtime/ws-client.js)):** `RelaySocketClient` manages `ws://`/`wss://` URL derivation, `JOIN_SESSION` auth, `requestId` Promise correlation (`sendCommand`), `25s` `PING`/`PONG` RTT tracking, and bounded exponential backoff + jitter (`1s`–`30s`) with automatic reauthentication and `SESSION_STATE` resync.
- **Page Integration:** Connected [`live-host.js`](../client/js/pages/live-host.js) (live WebSocket status + real-time `onlineCount`), [`student-live.js`](../client/js/pages/student-live.js), and [`student-qa.js`](../client/js/pages/student-qa.js) (live connection badge + `SESSION_NOTIFICATION` toasts).

---

## 5. Automated Tests & Actual Results

Executed `npm.cmd test` (`node --test tests/unit/*.test.js tests/integration/*.test.js tests/websocket/*.test.js`): **`40/40` passed, `0` failed**:

- **Module 5 WebSocket Tests ([`tests/websocket/ws.engine.test.js`](../tests/websocket/ws.engine.test.js), `4` multi-client test suites passed):**
  1. Host + `5` simultaneous Participants in Session A + Participant in Session B: verified `JOIN_SUCCESS`, `ACK`, `onlineCount === 5`, Session-scoped `SESSION_NOTIFICATION` delivery (`6` recipients in Session A, `0` leaks to Session B), Host-only `FORBIDDEN` rejection for Participants, and `onlineCount` decrement to `4` on disconnect.
  2. Participant reconnect: verified duplicate socket superseded (`4001`), `SESSION_STATE` resync, and `onlineCount === 1` without double counting.
  3. Validation & security: verified invalid token rejection (`AUTH_FAILED`), `INVALID_JSON`, `UNKNOWN_EVENT`, `PING`/`PONG`, `RATE_LIMITED` burst protection, and oversized payload rejection (`1009`).
  4. Heartbeat & shutdown: verified unresponsive socket (`autoPong: false`) terminated by heartbeat (`activeSockets === 0`) and healthy socket closed with `1001` on `wsServer.shutdown()`.
- **Modules 2–4 Regression Tests:** All `36` unit and REST integration tests continued to pass.
- **Static Frontend Check (`verify_static.mjs`):** `8` HTML pages, `22` local links/assets, `24` ES modules (`node --check` + imports), `0` errors.

---

## 6. Wireshark Demonstration & Remaining Work

- Full Wireshark capture instructions and filters (`tcp.port == 3000`, `http && tcp.port == 3000`, `websocket && tcp.port == 3000`, plus `wss://` TLS note) are documented in [`docs/networking-architecture.md`](networking-architecture.md).
- **Remaining work (Modules 6–8):** Live MCQ Polls (`Module 6`), live Q&A & moderation (`Module 7`), and Results/CSV export (`Module 8`).
