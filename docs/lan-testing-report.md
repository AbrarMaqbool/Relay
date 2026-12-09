# Relay — LAN & Network Testing Report

## 1. Scope & Test Environment
- **Host OS:** Windows
- **Runtime:** Node.js (`ws` WebSocket server + Express HTTP server on a single port)
- **Test Mode:** Automated unit, REST integration, and live WebSocket loopback tests (`127.0.0.1`) executed in this workspace.

## 2. Executed Tests (Verified)
- **HTTP Request/Response & Health:** Verified via `tests/integration/health.api.test.js`.
- **WebSocket HTTP Upgrade, Auth & Session Isolation:** Verified via `tests/websocket/ws.engine.test.js` (host + multiple simultaneous participants, session isolation, invalid auth/JSON/oversized payload/rate-limit rejection).
- **Heartbeat & Graceful Shutdown:** Verified via `tests/websocket/ws.engine.test.js` (ping/pong heartbeat termination and server shutdown cleanup).
- **Duplicate Connection & Reconnection:** Verified via `tests/websocket/ws.engine.test.js` (reconnecting participant replaces duplicate socket and restores `SESSION_STATE` without double counting).
- **Live Polling & Q&A Over WebSockets:** Verified via `tests/websocket/poll.live.test.js` and `tests/websocket/qa.live.test.js`.

## 3. Tests Requiring Additional Physical Devices / Internet Host (Not Executed Here)
- **Multi-Device Wi-Fi LAN Test:** Joining from a separate physical phone/laptop over Wi-Fi (`http://<LAN_IP>:3000`) was not executed because this automated environment has no second physical device.
- **Public Internet HTTPS/WSS Deployment Test:** Public internet deployment behind a TLS reverse proxy was not executed (no public hosting provisioned).
