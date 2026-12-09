import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { createApp } from '../../server/src/app.js';
import { loadConfig } from '../../server/src/config/env.js';
import { createHealthService } from '../../server/src/services/health.service.js';
import { createSessionService } from '../../server/src/services/session.service.js';
import { createParticipantService } from '../../server/src/services/participant.service.js';
import { createQrService } from '../../server/src/services/qr.service.js';
import { createHostAuthMiddleware } from '../../server/src/middleware/hostAuth.js';

function createInMemoryRelayStore() {
  const sessions = new Map();
  const participants = new Map();

  return {
    async insertSession(data) {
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
      };
      sessions.set(id, record);
      const { hostTokenHash: _h, ...pub } = record;
      return pub;
    },

    async findSessionByIdWithAuth(id) {
      return sessions.get(id) || null;
    },

    async findSessionsByTokenHashes(hashes) {
      const set = new Set(hashes);
      return [...sessions.values()]
        .filter((s) => set.has(s.hostTokenHash))
        .map(({ hostTokenHash: _h, ...pub }) => pub);
    },

    async updateSessionSettings(id, updates) {
      const s = sessions.get(id);
      if (!s) return null;
      Object.assign(s, updates, { updatedAt: new Date().toISOString() });
      const { hostTokenHash: _h, ...pub } = s;
      return pub;
    },

    async findSessionByCode(code) {
      for (const s of sessions.values()) {
        if (s.code.toUpperCase() === code.toUpperCase()) {
          const { hostTokenHash: _h, ...pub } = s;
          return pub;
        }
      }
      return null;
    },

    async insertParticipant({ sessionId, displayName, participantTokenHash }) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const rec = {
        id,
        sessionId,
        displayName: displayName ?? null,
        isAnonymous: (displayName ?? null) === null,
        participantTokenHash,
        joinedAt: now,
        lastSeenAt: now,
      };
      participants.set(id, rec);
      const { participantTokenHash: _h, ...pub } = rec;
      return pub;
    },

    async findParticipantBySessionAndTokenHash(sessionId, tokenHash) {
      for (const p of participants.values()) {
        if (p.sessionId === sessionId && p.participantTokenHash === tokenHash) {
          const { participantTokenHash: _h, ...pub } = p;
          return pub;
        }
      }
      return null;
    },

    async touchParticipantLastSeen(participantId) {
      const p = participants.get(participantId);
      if (!p) return null;
      p.lastSeenAt = new Date().toISOString();
      const { participantTokenHash: _h, ...pub } = p;
      return pub;
    },

    countParticipantsInSession(sessionId) {
      let count = 0;
      for (const p of participants.values()) {
        if (p.sessionId === sessionId) count += 1;
      }
      return count;
    },
  };
}

async function withRelayServer(fn) {
  const store = createInMemoryRelayStore();
  const appConfig = loadConfig({ NODE_ENV: 'test', PUBLIC_BASE_URL: 'https://relay.test' });
  const app = createApp({
    appConfig,
    healthService: createHealthService({ appConfig }),
    sessionService: createSessionService({ repo: store }),
    participantService: createParticipantService({ repo: store }),
    qrService: createQrService({ appConfig }),
    requireHostAuth: createHostAuthMiddleware({ findById: store.findSessionByIdWithAuth }),
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(baseUrl, store);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Multiple participants can join an active Session and reconnect without duplicates', async () => {
  await withRelayServer(async (baseUrl, store) => {
    const created = await (
      await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'CS-301: Live Join Test',
          allowAnonymousJoining: true,
          status: 'active',
        }),
      })
    ).json();

    // Public lookup by code
    const lookup = await fetch(`${baseUrl}/api/sessions/${created.session.code}`);
    assert.equal(lookup.status, 200);
    const lookupBody = await lookup.json();
    assert.equal(lookupBody.session.code, created.session.code);
    assert.equal(lookupBody.session.hostTokenHash, undefined);

    // Participant 1 joins with name
    const p1Res = await fetch(`${baseUrl}/api/sessions/${created.session.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Maya Lin' }),
    });
    assert.equal(p1Res.status, 201);
    const p1 = await p1Res.json();
    assert.equal(p1.reconnected, false);
    assert.equal(p1.participant.displayName, 'Maya Lin');
    assert.equal(p1.participant.participantTokenHash, undefined);
    assert.ok(p1.participantToken);

    // Participant 2 joins anonymously
    const p2Res = await fetch(`${baseUrl}/api/sessions/${created.session.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(p2Res.status, 201);
    const p2 = await p2Res.json();
    assert.equal(p2.participant.isAnonymous, true);
    assert.notEqual(p1.participant.id, p2.participant.id);

    // Participant 1 reconnects with reconnectToken -> no duplicate created
    const reconnectRes = await fetch(`${baseUrl}/api/sessions/${created.session.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reconnectToken: p1.participantToken }),
    });
    assert.equal(reconnectRes.status, 200);
    const reconnectBody = await reconnectRes.json();
    assert.equal(reconnectBody.reconnected, true);
    assert.equal(reconnectBody.participant.id, p1.participant.id);
    assert.equal(store.countParticipantsInSession(created.session.id), 2);

    // Verify /me endpoint
    const meRes = await fetch(`${baseUrl}/api/sessions/${created.session.code}/me`, {
      headers: { Authorization: `Bearer ${p1.participantToken}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal((await meRes.json()).participant.id, p1.participant.id);
  });
});

test('Joining rejects invalid code, closed Session, missing required name, and bad reconnect token', async () => {
  await withRelayServer(async (baseUrl) => {
    // Non-existent code -> 404
    const missing = await fetch(`${baseUrl}/api/sessions/NOPE-99/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Student' }),
    });
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error.code, 'SESSION_NOT_FOUND');

    // Closed session -> 409
    const closedSession = await (
      await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Draft Only', status: 'draft' }),
      })
    ).json();

    const joinDraft = await fetch(`${baseUrl}/api/sessions/${closedSession.session.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Student' }),
    });
    assert.equal(joinDraft.status, 409);
    assert.equal((await joinDraft.json()).error.code, 'SESSION_NOT_JOINABLE');

    // Name required when allowAnonymousJoining is false -> 400
    const namedOnly = await (
      await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Named Session',
          allowAnonymousJoining: false,
          status: 'active',
        }),
      })
    ).json();

    const anonAttempt = await fetch(`${baseUrl}/api/sessions/${namedOnly.session.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(anonAttempt.status, 400);
    assert.equal((await anonAttempt.json()).error.code, 'VALIDATION_ERROR');

    // Invalid reconnect token -> 401
    const badReconnect = await fetch(`${baseUrl}/api/sessions/${namedOnly.session.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reconnectToken: 'forged-or-stale-token-12345' }),
    });
    assert.equal(badReconnect.status, 401);
    assert.equal((await badReconnect.json()).error.code, 'PARTICIPANT_TOKEN_INVALID');
  });
});

test('QR endpoint requires Host auth and prevents Participants from accessing Host-only routes', async () => {
  await withRelayServer(async (baseUrl) => {
    const created = await (
      await fetch(`${baseUrl}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'QR Session', status: 'active' }),
      })
    ).json();

    const joined = await (
      await fetch(`${baseUrl}/api/sessions/${created.session.code}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: 'Student' }),
      })
    ).json();

    // Participant token cannot access Host QR or Host Settings
    const pQr = await fetch(`${baseUrl}/api/sessions/${created.session.id}/qr`, {
      headers: { Authorization: `Bearer ${joined.participantToken}` },
    });
    assert.equal(pQr.status, 403);
    assert.equal((await pQr.json()).error.code, 'HOST_AUTH_INVALID');

    const pSettings = await fetch(`${baseUrl}/api/sessions/${created.session.id}/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${joined.participantToken}`,
      },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(pSettings.status, 403);

    // Valid Host token retrieves QR SVG, DataURL, and joinUrl
    const hostQr = await fetch(`${baseUrl}/api/sessions/${created.session.id}/qr`, {
      headers: { Authorization: `Bearer ${created.hostToken}` },
    });
    assert.equal(hostQr.status, 200);
    const qrBody = await hostQr.json();
    assert.equal(qrBody.code, created.session.code);
    assert.equal(qrBody.joinUrl, `https://relay.test/participant/join.html?code=${created.session.code}`);
    assert.ok(qrBody.qrSvg.includes('<svg'));
    assert.ok(qrBody.qrDataUrl.startsWith('data:image/png;base64,'));
  });
});
