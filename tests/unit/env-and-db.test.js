import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../../server/src/config/env.js';
import { buildPoolOptions, buildSslOptions } from '../../server/src/config/database.js';
import { sanitizeValue } from '../../server/src/utils/logger.js';
import { listMigrationFiles } from '../../database/migrate.js';

test('loadConfig handles missing DB environment variables safely', () => {
  const cfg = loadConfig({});
  assert.equal(cfg.nodeEnv, 'development');
  assert.equal(cfg.host, '0.0.0.0');
  assert.equal(cfg.port, 3000);
  assert.equal(cfg.db.isConfigured, false);
  assert.equal(cfg.db.sslMode, 'require');
  assert.deepEqual(cfg.corsOrigins, []);
});

test('loadConfig validates invalid integer env vars', () => {
  assert.throws(() => loadConfig({ PORT: 'not-a-port' }), /Invalid integer configuration for PORT/);
  assert.throws(() => loadConfig({ PORT: '70000' }), /Invalid integer configuration for PORT/);
  assert.throws(() => loadConfig({ PGPOOL_MAX: '0' }), /Invalid integer configuration for PGPOOL_MAX/);
});

test('loadConfig parses DATABASE_URL and CORS_ORIGINS', () => {
  const cfg = loadConfig({
    NODE_ENV: 'production',
    PORT: '8080',
    CORS_ORIGINS: 'https://relay.example.com, http://192.168.1.10:3000 ',
    DATABASE_URL: 'postgresql://postgres:secret@db.example.supabase.co:5432/postgres',
  });

  assert.equal(cfg.isProduction, true);
  assert.equal(cfg.port, 8080);
  assert.equal(cfg.db.isConfigured, true);
  assert.deepEqual(cfg.corsOrigins, ['https://relay.example.com', 'http://192.168.1.10:3000']);
});

test('buildSslOptions enforces TLS unless explicitly disabled', () => {
  assert.deepEqual(buildSslOptions({ sslMode: 'require', sslRejectUnauthorized: false }), {
    rejectUnauthorized: false,
  });
  assert.deepEqual(buildSslOptions({ sslMode: 'require', sslRejectUnauthorized: true }), {
    rejectUnauthorized: true,
  });
  assert.equal(buildSslOptions({ sslMode: 'disable' }), false);
});

test('buildPoolOptions uses connectionString when DATABASE_URL is supplied', () => {
  const cfg = loadConfig({
    DATABASE_URL: 'postgresql://postgres:pw@host.example:6543/postgres',
  });
  const opts = buildPoolOptions(cfg.db);
  assert.equal(opts.connectionString, 'postgresql://postgres:pw@host.example:6543/postgres');
  assert.equal(opts.max, 10);
  assert.deepEqual(opts.ssl, { rejectUnauthorized: false });
});

test('sanitizeValue redacts secrets and PostgreSQL URI passwords', () => {
  const sanitized = sanitizeValue({
    password: 'super-secret-password',
    database_url: 'postgresql://user:mypass@host:5432/db',
    nested: 'postgresql://postgres:hidden123@aws-0.pooler.supabase.com:6543/postgres',
    safe: 'ok',
  });

  assert.equal(sanitized.password, '[REDACTED]');
  assert.equal(sanitized.database_url, '[REDACTED]');
  assert.equal(sanitized.nested, 'postgresql://postgres:***@aws-0.pooler.supabase.com:6543/postgres');
  assert.equal(sanitized.safe, 'ok');
});

test('initial SQL migration exists and defines all 7 PRD tables and key constraints', () => {
  const files = listMigrationFiles();
  assert.ok(files.includes('001_initial_schema.sql'));

  const sql = fs.readFileSync(
    path.resolve('database/migrations/001_initial_schema.sql'),
    'utf8'
  );

  for (const table of [
    'CREATE TABLE IF NOT EXISTS sessions',
    'CREATE TABLE IF NOT EXISTS participants',
    'CREATE TABLE IF NOT EXISTS polls',
    'CREATE TABLE IF NOT EXISTS poll_options',
    'CREATE TABLE IF NOT EXISTS poll_responses',
    'CREATE TABLE IF NOT EXISTS qa_questions',
    'CREATE TABLE IF NOT EXISTS qa_votes',
  ]) {
    assert.ok(sql.includes(table), `Missing DDL for ${table}`);
  }

  assert.ok(sql.includes('CONSTRAINT uq_sessions_code UNIQUE (code)'));
  assert.ok(sql.includes('CONSTRAINT uq_poll_responses_poll_participant UNIQUE (poll_id, participant_id)'));
  assert.ok(sql.includes('CONSTRAINT uq_qa_votes_question_participant UNIQUE (question_id, participant_id)'));
});
