# Relay — Project Demonstration Guide

## 1. Presentation Outline (5–7 Minutes)
1. **Problem & Goal:** Low-latency classroom polling and Q&A without third-party SaaS lock-in.
2. **Architecture:** Single-port Node.js server hosting Express REST APIs + `ws` WebSocket engine + PostgreSQL.
3. **Networking Concepts:** TCP 3-way handshake, HTTP `101 Switching Protocols` Upgrade, full-duplex JSON framing, session-scoped broadcasting, heartbeat, and reconnection.
4. **Live Demo:** Host creates session -> Student joins via code/QR -> Live Poll -> Live Q&A -> Analytics & CSV Export -> Wireshark packet inspection.

## 2. Step-by-Step Live Demonstration
1. **Start Backend:** Run `npm.cmd start` (binds `0.0.0.0:3000`). *Concept: TCP socket listening.*
2. **Open Host Dashboard:** Navigate to `http://localhost:3000/host/dashboard.html`. *Concept: HTTP GET static assets & REST API.*
3. **Create Session & Poll:** Create a session and launch a poll. *Concept: HTTP POST/PATCH persistence.*
4. **Join from Student Device:** Scan QR or open `http://<LAN_IP>:3000/participant/join.html?code=<CODE>`. *Concept: LAN IPv4 routing & WebSocket `101` Upgrade.*
5. **Live Poll & Q&A:** Submit a poll vote and a Q&A question/upvote on the student device; observe instant updates on the Host Dashboard. *Concept: Full-duplex WebSocket & session-scoped broadcast.*
6. **Analytics & CSV Export:** Open Session Results & Analytics (`results.html?id=<ID>`) and click **Export CSV**. *Concept: SQL aggregation & safe CSV download.*
7. **Wireshark Capture:** Filter `tcp.port == 3000`, `http`, and `websocket` (see [wireshark-testing-guide.md](file:///c:/Users/Alsaba/Pictures/Relay/docs/wireshark-testing-guide.md)) to show the `101 Switching Protocols` upgrade and live JSON frames.
