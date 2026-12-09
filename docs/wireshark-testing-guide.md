# Relay — Wireshark Testing Guide

## 1. Identifying Server IP & Port
- **Server IP:** Run `ipconfig` (Windows) or `hostname -I` (Linux) to find the host's LAN IPv4 address (e.g., `192.168.1.42`).
- **Relay TCP Port:** Default is `3000` (or the `PORT` environment variable). Both HTTP REST and WebSocket `/ws` share this single TCP port.

## 2. Starting a Wireshark Capture
1. Open **Wireshark** and select the active network interface (e.g., `Wi-Fi` or `Adapter for loopback traffic capture` for `127.0.0.1`).
2. Start the capture before opening Relay in the browser.

## 3. Useful Display Filters
- **All Relay traffic:** `tcp.port == 3000`
- **HTTP REST & Upgrade requests:** `http`
- **WebSocket frames (unencrypted):** `websocket`
- **TCP connection establishment (SYN):** `tcp.flags.syn == 1`

## 4. What to Inspect
- **TCP 3-Way Handshake & Termination:** Filter `tcp.port == 3000 && (tcp.flags.syn == 1 || tcp.flags.fin == 1)` to observe `SYN`, `SYN-ACK`, `ACK` on connect and `FIN-ACK` on disconnect.
- **WebSocket HTTP Upgrade Handshake:** Filter `http` and look for `GET /ws HTTP/1.1` with `Upgrade: websocket` and `Connection: Upgrade`, followed by `HTTP/1.1 101 Switching Protocols`.
- **Unencrypted WebSocket Messages:** On LAN `ws://`, filter `websocket` to inspect JSON envelopes (`JOIN_SESSION`, `SESSION_STATE`, `POLL_PUBLISHED`, `QA_SUBMIT_QUESTION`, `QA_VOTE_UPDATED`).
- **Heartbeat & Reconnection:** Observe periodic `PING` / `PONG` frames keeping the persistent TCP connection alive, and a new TCP `SYN` + `101 Switching Protocols` + `JOIN_SESSION` when a client reconnects.

## 5. HTTPS / WSS Encryption Behavior
When Relay is deployed behind a TLS reverse proxy (`https://` and `wss://`), **all HTTP headers and WebSocket payloads are encrypted inside TLS**. In an ordinary Wireshark capture without TLS session keys, you will only see TCP and TLSv1.2/TLSv1.3 records (`Application Data`)—WebSocket JSON payloads are **not** readable.

## 6. Network & Transport Concepts Demonstrated
- **Network Layer (IP):** IPv4 addressing (`192.168.x.x` LAN vs `127.0.0.1` loopback).
- **Transport Layer (TCP):** 3-way handshake, persistent full-duplex socket, flow control, and graceful `FIN` teardown.
- **Application Layer (HTTP & WebSocket):** Stateless REST requests vs. stateful `101 Switching Protocols` full-duplex messaging.
