import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { createApp } from '../../server/src/app.js';
import { loadConfig } from '../../server/src/config/env.js';
import { createHealthService } from '../../server/src/services/health.service.js';
import { createSessionService } from '../../server/src/services/session.service.js';
import { createHostAuthMiddleware } from '../../server/src/middleware/hostAuth.js';

function createInMemorySessionStore() {
  const sessions = new Map();

  return {
    async insertSession(data) {
      for (const s of sessions.values()) {
        if (s.code === data.code) {
          const err = new Error('duplicate key');
          err.code = '23505';
          err.constraint = 'uq_sessions_code';
          throw err;
        }
      }
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const record = {
        id,
        code: data.code,
        title: data.title,
        description: data.description,
        hostTokenHash: data.hostTokenHash,
        sessionMode: data.sessionMode,
        allowAnonymousJoining: data.allowAnonymousJoining,
        showResultsAutomatically: data.showResultsAutomatically,
        status: data.status,
        createdAt: now,
        updatedAt: now,
        startedAt: data.status === 'active' ? now : null,
        endedAt: null,
        participantCount: 0,
        pollCount: 0,
        questionCount: 0,
      };
      sessions.set(id, record);
      const { hostTokenHash: _h, ...publicRecord } = record;
      return publicRecord;
    },

    async findSessionByIdWithAuth(id) {
      return sessions.get(id) || null;
    },

    async findSessionsByTokenHashes(hashes) {
      const hashSet = new Set(hashes);
      const matched = [];
      for (const s of sessions.values()) {
        if (hashSet.has(s.hostTokenHash)) {
          const { hostTokenHash: _h, ...publicRecord } = s;
          matched.push(publicRecord);
        }
      }
      return matched.reverse();
    },

    async updateSessionSettings(id, updates) {
      const existing = sessions.get(id);
      if (!existing) return null;
      const now = new Date().toISOString();
      Object.assign(existing, updates, { updatedAt: now });
      if (updates.status === 'active') {
        existing.startedAt = existing.startedAt || now;
        existing.endedAt = null;
      } else if (updates.status === 'closed' || updates.status === 'completed') {
        existing.endedAt = now;
      }
      const { hostTokenHash: _h, ...publicRecord } = existing;
      return publicRecord;
    },
  };
}

async function withSessionServer(fn) {
  const store = createInMemorySessionStore();
  const appConfig = loadConfig({ NODE_ENV: 'test' });
  const healthService = createHealthService({ appConfig });
  const sessionService = createSessionService({ repo: store });
  const requireHostAuth = createHostAuthMiddleware({
    findById: store.findSessionByIdWithAuth,
  });

  const app = createApp({ appConfig, healthService, sessionService, requireHostAuth });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('POST /api/sessions creates a Session, hashes credential, and never exposes hostTokenHash', async () => {
  await withSessionServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'CS-301: Socket Programming',
        description: 'Live TCP & UDP checks',
        sessionMode: 'polls_and_qa',
        allowAnonymousJoining: true,
        showResultsAutomatically: true,
        status: 'draft',
      }),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.ok(body.session.id);
    assert.match(body.session.code, /^[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
    assert.equal(body.session.status, 'draft');
    assert.equal(body.session.hostTokenHash, undefined);
    assert.ok(body.hostToken && body.hostToken.length >= 32);
  });
});

test('POST /api/sessions rejects invalid configuration with 400 VALIDATION_ERROR', async () => {
  await withSessionServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Hi', sessionMode: 'bad_mode' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.ok(body.error.details.fields.title);
    assert.ok(body.error.details.fields.sessionMode);
  });
});

test('Protected Session endpoints enforce Host authentication and Session ownership', async () => {
  await withSessionServer(async (baseUrl) => {
    const createA = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Host A Session', status: 'active' }),
    });
    const sessionA = await createA.json();

    const createB = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Host B Session', status: 'active' }),
    });
    const sessionB = await createB.json();

    // Missing token -> 401
    const noAuth = await fetch(`${baseUrl}/api/sessions/${sessionA.session.id}`);
    assert.equal(noAuth.status, 401);
    assert.equal((await noAuth.json()).error.code, 'HOST_AUTH_REQUIRED');

    // Invalid UUID -> 400
    const badId = await fetch(`${baseUrl}/api/sessions/not-a-uuid`, {
      headers: { Authorization: `Bearer ${sessionA.hostToken}` },
    });
    assert.equal(badId.status, 400);
    assert.equal((await badId.json()).error.code, 'INVALID_SESSION_ID');

    // Host B token on Host A session -> 403
    const crossHost = await fetch(`${baseUrl}/api/sessions/${sessionA.session.id}`, {
      headers: { Authorization: `Bearer ${sessionB.hostToken}` },
    });
    assert.equal(crossHost.status, 403);
    assert.equal((await crossHost.json()).error.code, 'HOST_AUTH_INVALID');

    // Valid Host A token -> 200
    const validGet = await fetch(`${baseUrl}/api/sessions/${sessionA.session.id}`, {
      headers: { Authorization: `Bearer ${sessionA.hostToken}` },
    });
    assert.equal(validGet.status, 200);
    const getBody = await validGet.json();
    assert.equal(getBody.session.title, 'Host A Session');
    assert.equal(getBody.session.hostTokenHash, undefined);
  });
});

test('PATCH /api/sessions/:id/settings updates settings, closes, reopens, and blocks invalid transitions', async () => {
  await withSessionServer(async (baseUrl) => {
    const createRes = await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Draft Lecture', status: 'draft' }),
    });
    const { session, hostToken } = await createRes.json();

    // Publish draft -> active
    const pubRes = await fetch(`${baseUrl}/api/sessions/${session.id}/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${hostToken}`,
      },
      body: JSON.stringify({ status: 'active', title: 'Live Lecture' }),
    });
    assert.equal(pubRes.status, 200);
    const pubBody = await pubRes.json();
    assert.equal(pubBody.session.status, 'active');
    assert.equal(pubBody.session.title, 'Live Lecture');
    assert.ok(pubBody.session.startedAt);

    // Invalid active -> draft transition -> 409
    const badTrans = await fetch(`${baseUrl}/api/sessions/${session.id}/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${hostToken}`,
      },
      body: JSON.stringify({ status: 'draft' }),
    });
    assert.equal(badTrans.status, 409);
    assert.equal((await badTrans.json()).error.code, 'INVALID_STATUS_TRANSITION');

    // Complete and reopen
    const endRes = await fetch(`${baseUrl}/api/sessions/${session.id}/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${hostToken}`,
      },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(endRes.status, 200);
    assert.ok((await endRes.json()).session.endedAt);

    const reopenRes = await fetch(`${baseUrl}/api/sessions/${session.id}/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${hostToken}`,
      },
      body: JSON.stringify({ status: 'active' }),
    });
    assert.equal(reopenRes.status, 200);
    const reopenBody = await reopenRes.json();
    assert.equal(reopenBody.session.status, 'active');
    assert.equal(reopenBody.session.endedAt, null);
  });
});

test('POST /api/sessions/lookup returns only sessions owned by provided Host tokens', async () => {
  await withSessionServer(async (baseUrl) => {
    const a = await (
      await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Owned Session', status: 'active' }),
      })
    ).json();

    await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Other Host Session', status: 'active' }),
    });

    const lookupRes = await fetch(`${baseUrl}/api/sessions/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokens: [a.hostToken, 'invalid-token-that-matches-nothing'] }),
    });
    assert.equal(lookupRes.status, 200);
    const lookupBody = await lookupRes.json();
    assert.equal(lookupBody.summary.totalSessions, 1);
    assert.equal(lookupBody.summary.liveSessions, 1);
    assert.equal(lookupBody.sessions.length, 1);
    assert.equal(lookupBody.sessions[0].title, 'Owned Session');
  });
});
