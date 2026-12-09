import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../../server/src/app.js';
import { loadConfig } from '../../server/src/config/env.js';
import { createHealthService } from '../../server/src/services/health.service.js';

async function withTestServer({ env = {}, pingDb } = {}, fn) {
  const appConfig = loadConfig({ NODE_ENV: 'test', ...env });
  const healthService = createHealthService({ appConfig, pingDb });
  const app = createApp({ appConfig, healthService });
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/health returns 200 and application status', async () => {
  await withTestServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');

    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'relay-api');
    assert.equal(body.environment, 'test');
    assert.equal(typeof body.uptimeSeconds, 'number');
  });
});

test('GET /api/health?verbose=true includes safe metadata without secrets', async () => {
  await withTestServer(
    { env: { DATABASE_URL: 'postgresql://postgres:secretpw@db.example:5432/postgres' } },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health?verbose=true`);
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.equal(text.includes('secretpw'), false);
      const body = JSON.parse(text);
      assert.equal(body.details.databaseConfigured, true);
    }
  );
});

test('GET /api/health rejects invalid query parameters with 400 VALIDATION_ERROR', async () => {
  await withTestServer({}, async (baseUrl) => {
    const badVal = await fetch(`${baseUrl}/api/health?verbose=maybe`);
    assert.equal(badVal.status, 400);
    const badValJson = await badVal.json();
    assert.equal(badValJson.error.code, 'VALIDATION_ERROR');

    const extraKey = await fetch(`${baseUrl}/api/health?unknown=1`);
    assert.equal(extraKey.status, 400);
    const extraKeyJson = await extraKey.json();
    assert.equal(extraKeyJson.error.code, 'VALIDATION_ERROR');
  });
});

test('GET /api/health/db returns 503 DATABASE_NOT_CONFIGURED when DB env is missing', async () => {
  await withTestServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health/db`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.status, 'degraded');
    assert.equal(body.database.configured, false);
    assert.equal(body.database.connected, false);
    assert.equal(body.error.code, 'DATABASE_NOT_CONFIGURED');
  });
});

test('GET /api/health/db returns 200 when database connectivity check succeeds', async () => {
  await withTestServer(
    {
      env: { DATABASE_URL: 'postgresql://postgres:pw@db.example:5432/postgres' },
      pingDb: async () => ({
        connected: true,
        latencyMs: 12,
        serverTime: '2026-12-05T09:00:00.000Z',
        databaseName: 'postgres',
      }),
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health/db`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, 'ok');
      assert.equal(body.database.configured, true);
      assert.equal(body.database.connected, true);
      assert.equal(body.database.latencyMs, 12);
    }
  );
});

test('GET /api/health/db returns 503 DATABASE_UNAVAILABLE without leaking errors when DB fails', async () => {
  await withTestServer(
    {
      env: { DATABASE_URL: 'postgresql://postgres:topsecret@db.example:5432/postgres' },
      pingDb: async () => {
        throw new Error('connect ECONNREFUSED postgresql://postgres:topsecret@db.example:5432');
      },
    },
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health/db`);
      assert.equal(res.status, 503);
      const raw = await res.text();
      assert.equal(raw.includes('topsecret'), false);
      const body = JSON.parse(raw);
      assert.equal(body.status, 'degraded');
      assert.equal(body.database.connected, false);
      assert.equal(body.error.code, 'DATABASE_UNAVAILABLE');
    }
  );
});

test('Unknown /api/* routes return structured 404 JSON', async () => {
  await withTestServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/sessions`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error.code, 'NOT_FOUND');
  });
});

test('Express serves existing Module 1 static frontend pages and CSS assets', async () => {
  await withTestServer({}, async (baseUrl) => {
    const paths = [
      '/',
      '/index.html',
      '/host/index.html',
      '/host/builder.html',
      '/host/live.html',
      '/host/results.html',
      '/participant/join.html',
      '/participant/live.html',
      '/participant/qa.html',
      '/css/tokens.css',
      '/assets/relay-logo.svg',
    ];

    for (const p of paths) {
      const res = await fetch(`${baseUrl}${p}`);
      assert.equal(res.status, 200, `Expected 200 for ${p}`);
    }
  });
});

test('Production CORS rejects disallowed origins and allows configured origins', async () => {
  await withTestServer(
    {
      env: {
        NODE_ENV: 'production',
        CORS_ORIGINS: 'https://relay.university.edu',
      },
    },
    async (baseUrl) => {
      const blocked = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(blocked.status, 403);
      const blockedBody = await blocked.json();
      assert.equal(blockedBody.error.code, 'CORS_ORIGIN_DENIED');

      const allowed = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: 'https://relay.university.edu' },
      });
      assert.equal(allowed.status, 200);
      assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://relay.university.edu');
    }
  );
});
