# Relay — Technical Documentation (Computer Networks Project)

## 1. Project Overview & Objectives
**Relay** is a real-time classroom engagement platform enabling instructors (Hosts) to run live polls and moderated Q&A sessions with students (Participants) over a local area network (LAN) or the internet.

## 2. Problem Statement
Traditional classroom polling and Q&A tools often rely on third-party SaaS platforms or polling loops that introduce latency and hide the underlying network behavior. Relay demonstrates a self-hosted, low-latency client-server architecture built directly on HTTP/REST, WebSockets (`ws`), TCP/IP, and PostgreSQL.

## 3. Functional & Non-Functional Requirements
- **Functional:** Session creation & lifecycle (`draft`, `active`/`open`, `completed`), QR/code joining, live MCQ polling with timed/manual close, moderated/unmoderated Q&A with upvoting & pinning, session analytics, and CSV export.
- **Non-Functional:** Low-latency real-time broadcast, session isolation, SHA-256 hashed credentials, rate limiting, and responsive Vanilla JS UI.

## 4. System & Client-Server Architecture
```
+-------------------+        HTTP/REST + WS (/ws)        +-----------------------------+
|  Host Browser     | <--------------------------------> |  Node.js + Express + ws     |
+-------------------+                                    |  (Single HTTP Server Port)  |
                                                         |                             |
+-------------------+        HTTP/REST + WS (/ws)        |  - REST Controllers         |
|  Student Browser  | <--------------------------------> |  - WS ConnectionManager     |
+-------------------+                                    |  - Services & Validators    |
                                                         +--------------+--------------+
                                                                        |
                                                                   TCP/TLS (pg)
                                                                        |
                                                         +--------------v--------------+
                                                         |  PostgreSQL (Supabase)      |
                                                         +-----------------------------+
```

## 5. Technology Stack & Justification
- **Frontend:** HTML5, CSS3, Vanilla ES Modules (zero build step, direct browser WebSocket API).
- **Backend:** Node.js + Express.js + `ws` (single-port HTTP + WebSocket server, full control over upgrade, heartbeat, and framing).
- **Database:** PostgreSQL (`pg` driver) for relational integrity, unique constraints, and transactional vote recording.

## 6. Network Communication Architecture
### HTTP REST vs. WebSocket
- **HTTP REST (`/api/*`):** Stateless request/response for session creation, participant joining, QR generation, poll management, historical analytics, and CSV export.
- **WebSocket (`/ws`):** Stateful, persistent, full-duplex TCP connection for real-time poll launches, vote updates, Q&A submissions, and participant presence counts.

### TCP Connection & WebSocket Handshake
1. Client initiates TCP 3-way handshake (`SYN`, `SYN-ACK`, `ACK`) to `HOST:PORT`.
2. Client sends `GET /ws HTTP/1.1` with `Upgrade: websocket` and `Connection: Upgrade`.
3. Server responds `HTTP/1.1 101 Switching Protocols`.
4. Client sends `JOIN_SESSION` with its session credential; server verifies the SHA-256 hash and replies `JOIN_SUCCESS` + `SESSION_STATE`.

### Session-Based Broadcasting, Heartbeat & Reconnection
- `ConnectionManager` groups authenticated sockets by `sessionId` so broadcasts never leak across sessions.
- Server sends periodic WebSocket `ping` frames and terminates unresponsive sockets.
- `RelaySocketClient` (`client/js/realtime/ws-client.js`) uses bounded exponential backoff to reconnect and re-authenticate with the participant's reconnect token without creating duplicate database records.

## 7. LAN & Internet Deployment Architecture
- **LAN:** Binds `0.0.0.0:3000`; `network.js` detects the host LAN IPv4 address for QR codes when `PUBLIC_BASE_URL` is unset.
- **Internet:** Runs behind a TLS-terminating reverse proxy (`https://` / `wss://`) with `trust proxy: 1` and `CORS_ORIGINS` enforcement.

## 8. Database Architecture
7 core tables (`sessions`, `participants`, `polls`, `poll_options`, `poll_responses`, `qa_questions`, `qa_votes`) defined in `database/migrations/001_initial_schema.sql` and `002_session_qa_moderation.sql`, with unique constraints preventing duplicate poll responses and duplicate Q&A upvotes.

## 9. Security Considerations
- Host tokens and participant reconnect tokens are stored only as SHA-256 hashes (`hashToken`).
- Rate limiting on WebSocket messages, 64KB payload cap, and strict UUID/input validation.
- CSV export escapes quotes/commas/newlines and prefixes formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`.

## 10. Testing Methodology & Results
Automated unit, REST integration, and live WebSocket tests (`npm.cmd test`) pass **50/50** (`0` failures). Multi-device physical Wi-Fi and public internet deployments are documented in `docs/lan-testing-report.md`.
