# Relay — Networking Architecture & Wireshark Demonstration Guide

**Default configured server port:** `3000` (configurable via `PORT` in `.env`)  
**WebSocket endpoint path:** `/ws` (`ws://<host>:3000/ws` in LAN/local mode, `wss://<domain>/ws` behind TLS in Internet mode)  
**Primary source of truth:** [`docs/PRD.md`](PRD.md) (Sections 8, 10, and 12 Module 9)

---

## 1. Transport & Application Layer Architecture

Relay operates over a **single Node.js `http.Server`** (`server/src/server.js`) that serves both:
1. **HTTP/1.1 REST & Static Assets** via Express (`GET /api/*`, `POST /api/*`, `PATCH /api/*`, `client/` static files).
2. **Full-Duplex WebSockets (RFC 6455)** via the `ws` library attached to the same TCP listening socket on `/ws`.

```text
Browser (Native WebSocket)                     Node.js Server (PORT=3000)
──────────────────────────                     ──────────────────────────
1. TCP 3-Way Handshake   ─── SYN ───────────▶  Kernel TCP Stack (0.0.0.0:3000)
                         ◀── SYN-ACK ────────
                         ─── ACK ───────────▶

2. HTTP Upgrade Request  ─── GET /ws ───────▶  http.Server 'upgrade' -> wsServer
   (Upgrade: websocket,      101 Switching     (ws handshake complete; socket
    Sec-WebSocket-Key)   ◀── Protocols ──────   stays open on same TCP stream)

3. App-Layer Auth        ─── JOIN_SESSION ──▶  Verify Host/Participant token hash
                         ◀── JOIN_SUCCESS ───  Register in ConnectionManager
                         ◀── SESSION_STATE ──  Send current Session snapshot

4. Full-Duplex Live      ◀── Broadcasts ─────  Session-scoped event delivery
   Communication         ─── Commands / PING ▶ Validated, rate-limited, ACK/PONG

5. Connection Close      ─── Close Frame ───▶  Unregister socket, update onlineCount
```

---

## 2. Lifecycle & Protocol Stages

### 2.1 TCP & HTTP Upgrade Handshake
- Client opens a TCP connection to `<server-ip>:3000` (`SYN` → `SYN-ACK` → `ACK`).
- Browser sends `GET /ws HTTP/1.1` with `Connection: Upgrade`, `Upgrade: websocket`, `Sec-WebSocket-Version: 13`, and a base64 `Sec-WebSocket-Key`.
- Server responds with `HTTP/1.1 101 Switching Protocols` and `Sec-WebSocket-Accept`, switching the persistent TCP connection from HTTP framing to RFC 6455 WebSocket frames.

### 2.2 Full-Duplex Messaging & Frame Masking
- **Client → Server frames** are **masked** (4-byte masking key per RFC 6455) and carry JSON envelopes (`type`, `requestId`, `payload`).
- **Server → Client frames** are **unmasked** and carry server events (`JOIN_SUCCESS`, `SESSION_STATE`, `PARTICIPANT_COUNT_UPDATED`, `SESSION_NOTIFICATION`), `ACK`, or `ERROR`.
- Maximum payload size is enforced at `16 KB` (`16,384` bytes); oversized frames are rejected with WebSocket close code `1009`.

### 2.3 Heartbeat Traffic (Dual-Layer)
1. **RFC 6455 Protocol Ping/Pong:** Every `30s`, `wsServer` sends a WebSocket `Ping` control frame (`0x9`). Healthy clients reply automatically with `Pong` (`0xA`). Clients that miss a cycle (`isAlive === false`) are terminated to prevent leaked sockets.
2. **Application-Layer `PING` / `PONG`:** `RelaySocketClient` sends JSON `PING` (`{ clientTime }`) every `25s`; the server replies with `PONG` (`{ clientTime, serverTime }`), allowing the client to compute round-trip time (`RTT`).

### 2.4 Connection Termination & Reconnection
- **Graceful client close:** Client sends WebSocket Close (`1000`); server removes the socket from `ConnectionManager` and broadcasts updated `PARTICIPANT_COUNT_UPDATED` to the Session.
- **Graceful server shutdown:** `SIGINT` / `SIGTERM` sends Close (`1001` Going Away) to all open sockets before closing HTTP and PostgreSQL pools.
- **Duplicate/stale reconnects:** When a Participant reconnects with their existing `participantToken`, `ConnectionManager` supersedes any older open socket (`4001`), reauthenticates `JOIN_SESSION`, sends a fresh `SESSION_STATE`, and keeps `onlineCount` accurate without double-counting.
- **Client backoff:** `RelaySocketClient` uses bounded exponential backoff with jitter (`1000ms * 2^attempt`, capped at `30,000ms`) and does not retry on permanent close codes (`1000`, `4001`, `4003`).

---

## 3. Wireshark Inspection Guide (LAN / Localhost)

### 3.1 Capture Setup
- **Localhost (same machine):** Select the **Adapter for loopback traffic capture (`Npcap Loopback Adapter`)** in Wireshark.
- **LAN classroom demo (two devices):** Select the host laptop's **Wi-Fi / Ethernet** interface.
- Start Relay locally with `PORT=3000`:
  ```powershell
  npm.cmd start
  ```

### 3.2 Recommended Wireshark Display Filters

| Goal | Wireshark Display Filter | What to Observe |
|---|---|---|
| All Relay TCP + HTTP + WS traffic | `tcp.port == 3000` | Full TCP 3-way handshake (`SYN`, `SYN-ACK`, `ACK`), HTTP requests, WebSocket frames, and `FIN`/`RST` teardown |
| HTTP REST & WS Upgrade only | `http && tcp.port == 3000` | `POST /api/sessions`, `POST /api/sessions/:code/join`, `GET /ws` Upgrade request, and `101 Switching Protocols` |
| WebSocket frames only | `websocket && tcp.port == 3000` | Masked client JSON frames (`JOIN_SESSION`, `PING`), unmasked server JSON frames (`JOIN_SUCCESS`, `SESSION_STATE`, `PONG`), and `Ping`/`Pong`/`Close` control frames |

> **Important TLS (`wss://`) Note:** In Internet mode behind HTTPS/TLS termination, TCP payload bytes are encrypted (`TLSv1.2`/`TLSv1.3`). Wireshark will show the TCP handshake and TLS handshake (`Client Hello` / `Server Hello`), **not** plaintext HTTP headers or WebSocket JSON payloads, unless TLS session keys (`SSLKEYLOGFILE`) are configured for controlled debugging. Use LAN `http://` + `ws://` mode when demonstrating plaintext protocol frames in class.
