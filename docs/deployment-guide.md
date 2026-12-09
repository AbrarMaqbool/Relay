# Relay — Deployment Guide (LAN & Internet)

## 1. Prerequisites
- **Node.js** v20+ (`node -v`)
- **PostgreSQL** (Supabase-hosted PostgreSQL or local PostgreSQL)
- Database schema applied from `database/migrations/001_initial_schema.sql` and `database/migrations/002_session_qa_moderation.sql`

## 2. Environment Variables
Configure `.env` (never commit `.env` to source control):

```env
NODE_ENV=production
HOST=0.0.0.0
PORT=3000

# Canonical public URL (set for internet deployment or fixed LAN hostname)
PUBLIC_BASE_URL=https://relay.example.com

# Comma-separated allowed origins in production
CORS_ORIGINS=https://relay.example.com

# PostgreSQL / Supabase connection
DATABASE_URL=postgresql://postgres:<PASSWORD>@<HOST>:5432/postgres
PGSSLMODE=require
PGSSL_REJECT_UNAUTHORIZED=false
```

## 3. LAN Deployment (Classroom Wi-Fi / Local Network)
1. **Find the Host Machine's LAN IPv4 Address** (Windows PowerShell):
   ```powershell
   ipconfig
   ```
   Look for `IPv4 Address` under your active Wi-Fi or Ethernet adapter (e.g., `192.168.1.42`).
2. **Allow Inbound TCP Traffic on Windows Firewall:**
   Open PowerShell as Administrator and allow port `3000` (or your configured `PORT`):
   ```powershell
   New-NetFirewallRule -DisplayName "Relay Classroom Server" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
   ```
3. **Start Relay:**
   ```powershell
   $env:HOST="0.0.0.0"
   $env:PORT="3000"
   npm.cmd start
   ```
4. **Access from Host & Student Devices:**
   - Host opens `http://localhost:3000` or `http://192.168.1.42:3000`.
   - Student devices on the same Wi-Fi scan the QR code or open `http://192.168.1.42:3000/participant/join.html?code=<CODE>`.
   - `ws-client.js` automatically connects to `ws://192.168.1.42:3000/ws`.

## 4. Internet Deployment Readiness (HTTPS / WSS)
Relay is designed to run behind a TLS-terminating reverse proxy (e.g., Nginx, Caddy, Cloudflare, or Render/Railway):
- **Trusted Proxy:** `app.set('trust proxy', 1)` is enabled in `server/src/app.js` so `X-Forwarded-Proto` and client IPs are respected.
- **WebSocket Upgrade:** Ensure your reverse proxy forwards `Upgrade` and `Connection: upgrade` headers for `/ws`:
  ```nginx
  location /ws {
      proxy_pass http://127.0.0.1:3000;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
      proxy_set_header Host $host;
      proxy_set_header X-Forwarded-Proto $scheme;
  }
  ```
- **CORS & Origin Validation:** Set `NODE_ENV=production` and `CORS_ORIGINS=https://your-domain.com` so both REST and WebSocket origins are validated.
- **Secrets:** Keep `DATABASE_URL` and database credentials strictly in server-side environment variables.

## 5. Troubleshooting
- **Students cannot reach `192.168.x.x:3000`:** Verify Windows Firewall rule, confirm both devices are on the same subnet (not guest Wi-Fi with AP isolation), and verify `HOST=0.0.0.0`.
- **QR code shows `localhost`:** Set `PUBLIC_BASE_URL=http://<LAN_IP>:3000` or access the Host Dashboard via `http://<LAN_IP>:3000`.
- **WebSocket fails behind proxy:** Verify `Upgrade` / `Connection` headers are forwarded and `CORS_ORIGINS` includes the exact `https://` origin.
