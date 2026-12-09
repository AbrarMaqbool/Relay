# Relay — Module 9 Completion Report: LAN/Internet Deployment & Network Testing

## 1. Summary
Module 9 verifies Relay's LAN and Internet deployment readiness and documents network reliability and Wireshark inspection procedures.

## 2. Configuration & Readiness Verified
- **LAN Binding:** `HOST` defaults to `0.0.0.0` and `PORT` defaults to `3000` in [env.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/config/env.js).
- **QR & Join Links:** [network.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/utils/network.js) detects the host LAN IPv4 address (`detectLanIpv4`) when `PUBLIC_BASE_URL` is unset and accessed via `localhost`.
- **Internet / Reverse Proxy Readiness:** `app.set('trust proxy', 1)` in [app.js](file:///c:/Users/Alsaba/Pictures/Relay/server/src/app.js), configurable `CORS_ORIGINS`, and automatic `ws://` / `wss://` protocol selection in [ws-client.js](file:///c:/Users/Alsaba/Pictures/Relay/client/js/realtime/ws-client.js).

## 3. Files Created
- [deployment-guide.md](file:///c:/Users/Alsaba/Pictures/Relay/docs/deployment-guide.md)
- [lan-testing-report.md](file:///c:/Users/Alsaba/Pictures/Relay/docs/lan-testing-report.md)
- [wireshark-testing-guide.md](file:///c:/Users/Alsaba/Pictures/Relay/docs/wireshark-testing-guide.md)
- [module-9-report.md](file:///c:/Users/Alsaba/Pictures/Relay/docs/module-9-report.md)

## 4. Test Results
- `npm.cmd test`: **50/50** tests passing (`0` failures), covering HTTP health, CORS, WebSocket upgrade/auth, session isolation, heartbeat/shutdown, reconnection without duplicates, live polling, live Q&A, and analytics/CSV export.
- **Not Executed:** Multi-device physical Wi-Fi LAN test and public internet HTTPS/WSS deployment test (no second physical device or public hosting provisioned in this environment).
