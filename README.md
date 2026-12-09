# Relay — Real-Time Classroom Engagement Platform

Relay is a self-hosted classroom polling and Q&A web application built with **HTML5/CSS3/Vanilla JS**, **Node.js + Express**, **WebSockets (`ws`)**, and **PostgreSQL (Supabase)**.

## Features
- **Host Dashboard & Session Builder:** Create sessions, configure settings, and generate QR join codes.
- **Live Polling:** Launch MCQ polls, stream real-time vote counts, close polls, and reveal correct answers.
- **Live Q&A:** Participant question submission, optional moderation queue, one-vote-per-participant upvoting, pinning, and host answers.
- **Results & CSV Export:** Session summary KPIs, per-poll distributions, Q&A rankings, and formula-injection-safe CSV export.

## Technology Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES Modules), native `WebSocket` API
- **Backend:** Node.js, Express.js, `ws`, `pg`, `dotenv`, `qrcode`
- **Database:** PostgreSQL (Supabase-hosted or local)

## Prerequisites & Setup
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   Copy `.env.example` to `.env` and set `DATABASE_URL` (or `PGHOST`/`PGUSER`/`PGPASSWORD`).
3. **Apply database migrations:**
   Run `database/migrations/001_initial_schema.sql` and `database/migrations/002_session_qa_moderation.sql` against your PostgreSQL database.
4. **Start Relay:**
   ```bash
   npm start
   ```
   Open `http://localhost:3000` (or `http://<LAN_IP>:3000` from other devices on the same Wi-Fi).

## Testing
```bash
npm test
```

## Documentation
- [Technical Documentation](file:///c:/Users/Alsaba/Pictures/Relay/docs/technical-documentation.md)
- [Demo Guide](file:///c:/Users/Alsaba/Pictures/Relay/docs/demo-guide.md)
- [Deployment Guide](file:///c:/Users/Alsaba/Pictures/Relay/docs/deployment-guide.md)
- [Supabase Setup Guide](file:///c:/Users/Alsaba/Pictures/Relay/docs/supabase-setup-guide.md)
- [Wireshark Testing Guide](file:///c:/Users/Alsaba/Pictures/Relay/docs/wireshark-testing-guide.md)
- [Final QA Report](file:///c:/Users/Alsaba/Pictures/Relay/docs/final-qa-report.md)
