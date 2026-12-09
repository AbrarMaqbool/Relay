# Relay — Supabase PostgreSQL Setup Guide

## 1. Create a Supabase Project
1. Sign in to [Supabase](https://supabase.com) and click **New Project**.
2. Choose your organization, enter a project name (e.g., `relay-classroom`), set a strong database password, and select a region close to your users.

## 2. Obtain the PostgreSQL Connection String
1. In your Supabase project dashboard, open **Project Settings -> Database** (or click **Connect** in the top bar).
2. Copy the **Connection string (URI)** (Session pooler or Transaction pooler on port `6543` / `5432`).
   Example format:
   ```text
   postgresql://postgres.<PROJECT_REF>:<YOUR-PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres
   ```

## 3. Configure `.env`
1. Copy `.env.example` to `.env` in the project root:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Set `DATABASE_URL` and TLS settings in `.env`:
   ```env
   DATABASE_URL=postgresql://postgres.<PROJECT_REF>:<YOUR-PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres
   PGSSLMODE=require
   PGSSL_REJECT_UNAUTHORIZED=false
   ```
   > **Security:** Never commit `.env` or expose `DATABASE_URL` in frontend JavaScript.

## 4. Execute Database Migrations (In Order)
1. Open **SQL Editor** in your Supabase dashboard.
2. Run `database/migrations/001_initial_schema.sql`.
3. Run `database/migrations/002_session_qa_moderation.sql`.
4. Both migrations use `IF NOT EXISTS` / additive `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` so they are safe to re-run without dropping data.

## 5. Verify Connection & Run Live Integration Tests
1. Start Relay:
   ```powershell
   npm.cmd start
   ```
2. Check database health:
   ```powershell
   Invoke-RestMethod http://localhost:3000/api/health/db
   ```
   Expected response: `{ "status": "ok", "database": "connected" }`.
3. Run the test suite (including live Supabase integration tests):
   ```powershell
   npm.cmd test
   ```
