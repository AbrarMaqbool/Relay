import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { WebSocket } from 'ws';
import { createApp } from '../../server/src/app.js';
import { loadConfig } from '../../server/src/config/env.js';
import { createHealthService } from '../../server/src/services/health.service.js';
import { createSessionService } from '../../server/src/services/session.service.js';
import { createParticipantService } from '../../server/src/services/participant.service.js';
import { createQrService } from '../../server/src/services/qr.service.js';
import { createHostAuthMiddleware } from '../../server/src/middleware/hostAuth.js';
import { createRelayWsServer } from '../../server/src/sockets/wsServer.js';
import { MAX_MESSAGE_BYTES, WS_ERROR_CODES, WS_EVENTS } from '../../server/src/sockets/protocol.js';

function createStore() {
  const sessions = new Map();
  const participants = new Map();

  return {
    async insertSession(data) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const rec = {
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
      sessions.set(id, rec);
      const { hostTokenHash: _h, ...pub } = rec;
      return pub;
    },
    async findSessionByIdWithAuth(id) {
      return sessions.get(id) || null;
    },
    async findSessionsByTokenHashes() { return []; },
    async updateSessionSettings() { return null; },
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
    async touchParticipantLastSeen(id) {
      const p = participants.get(id);
      if (!p) return null;
      p.lastSeenAt = new Date().toISOString();
      const { participantTokenHash: _h, ...pub } = p;
      return pub;
    },
  };
}

async function createWsTestEnv(wsOpts = {}) {
  const store = createStore();
  const appConfig = loadConfig({ NODE_ENV: 'test' });
  const app = createApp({
    appConfig,
    healthService: createHealthService({ appConfig }),
    sessionService: createSessionService({ repo: store }),
    participantService: createParticipantService({ repo: store }),
    qrService: createQrService({ appConfig }),
    requireHostAuth: createHostAuthMiddleware({ findById: store.findSessionByIdWithAuth }),
  });

  const httpServer = http.createServer(app);
  const wsServer = createRelayWsServer({
    httpServer,
    appConfig,
    repos: store,
    heartbeatIntervalMs: wsOpts.heartbeatIntervalMs ?? 60_000,
    authTimeoutMs: wsOpts.authTimeoutMs ?? 5_000,
    rateLimitMax: wsOpts.rateLimitMax ?? 20,
    rateLimitWindowMs: wsOpts.rateLimitWindowMs ?? 10_000,
  });

  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  return {
    baseUrl,
    wsUrl,
    wsServer,
    async close() {
      await wsServer.shutdown();
      await new Promise((resolve) => httpServer.close(resolve));
    },
  };
}

function connectWs(wsUrl, { autoPong = true } = {}) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const messages = [];
    const waiters = [];

    if (!autoPong) {
      ws.pong = () => {};
      // Override ping listener behavior by disabling auto-pong via internal flag if needed;
      // in ws library, handleProtocols/autoPong can't be disabled after construction,
      // so pass autoPong option to WebSocket constructor when false.
    }

    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      messages.push(msg);
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        const w = waiters[i];
        if (w.predicate(msg)) {
          waiters.splice(i, 1);
          w.resolve(msg);
        }
      }
    });

    ws.on('open', () => {
      resolve({
        ws,
        messages,
        send(obj) {
          ws.send(JSON.stringify(obj));
        },
        waitFor(predicate, timeoutMs = 2000) {
          const existing = messages.find(predicate);
          if (existing) return Promise.resolve(existing);
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              rej(new Error('Timed out waiting for WebSocket message'));
            }, timeoutMs);
            waiters.push({
              predicate,
              resolve: (m) => {
                clearTimeout(timer);
                res(m);
              },
            });
          });
        },
        waitForClose(timeoutMs = 2000) {
          if (ws.readyState === WebSocket.CLOSED) return Promise.resolve();
          return new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error('Timed out waiting for close')), timeoutMs);
            ws.once('close', (code) => {
              clearTimeout(timer);
              res(code);
            });
          });
        },
      });
    });

    ws.on('error', reject);
  });
}

async function createAndJoin(baseUrl, title, participantNames = []) {
  const created = await (
    await fetch(`${baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, status: 'active', allowAnonymousJoining: true }),
    })
  ).json();

  const participants = [];
  for (const name of participantNames) {
    const joined = await (
      await fetch(`${baseUrl}/api/sessions/${created.session.code}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: name }),
      })
    ).json();
    participants.push(joined);
  }
  return { session: created.session, hostToken: created.hostToken, participants };
}

test('Host and multiple simultaneous Participants connect, authenticate, and isolate Sessions', async () => {
  const env = await createWsTestEnv();
  try {
    const sessA = await createAndJoin(env.baseUrl, 'Session A', ['P1', 'P2', 'P3', 'P4', 'P5']);
    const sessB = await createAndJoin(env.baseUrl, 'Session B', ['B1']);

    const hostA = await connectWs(env.wsUrl);
    hostA.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'host-join-1',
      payload: { sessionId: sessA.session.id, token: sessA.hostToken },
    });
    const hostSuccess = await hostA.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);
    assert.equal(hostSuccess.payload.role, 'host');
    const hostAck = await hostA.waitFor((m) => m.type === WS_EVENTS.ACK && m.requestId === 'host-join-1');
    assert.equal(hostAck.success, true);

    // Connect 5 simultaneous participants to Session A
    const clientsA = await Promise.all(
      sessA.participants.map(async (p, idx) => {
        const c = await connectWs(env.wsUrl);
        c.send({
          type: WS_EVENTS.JOIN_SESSION,
          requestId: `p-join-${idx}`,
          payload: { sessionCode: sessA.session.code, token: p.participantToken },
        });
        await c.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);
        return c;
      })
    );

    // Host A sees onlineCount === 5
    const countEvent = await hostA.waitFor(
      (m) => m.type === WS_EVENTS.PARTICIPANT_COUNT_UPDATED && m.payload.onlineCount === 5
    );
    assert.equal(countEvent.payload.onlineCount, 5);

    // Connect Participant B1 to Session B
    const clientB = await connectWs(env.wsUrl);
    clientB.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'b-join',
      payload: { sessionCode: sessB.session.code, token: sessB.participants[0].participantToken },
    });
    await clientB.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);

    // Host A broadcasts SESSION_NOTIFICATION -> Session A clients receive it, Session B does NOT
    hostA.send({
      type: WS_EVENTS.SESSION_NOTIFICATION,
      requestId: 'notify-1',
      payload: { message: 'Welcome to Session A!', level: 'info' },
    });

    await Promise.all(
      clientsA.map((c) =>
        c.waitFor(
          (m) => m.type === WS_EVENTS.SESSION_NOTIFICATION && m.payload.message === 'Welcome to Session A!'
        )
      )
    );
    const notifyAck = await hostA.waitFor((m) => m.type === WS_EVENTS.ACK && m.requestId === 'notify-1');
    assert.equal(notifyAck.payload.delivered, 6); // Host + 5 participants

    await new Promise((r) => setTimeout(r, 80));
    const leakedToB = clientB.messages.some((m) => m.type === WS_EVENTS.SESSION_NOTIFICATION);
    assert.equal(leakedToB, false);

    // Participant cannot send Host-only SESSION_NOTIFICATION -> FORBIDDEN
    clientsA[0].send({
      type: WS_EVENTS.SESSION_NOTIFICATION,
      requestId: 'forged-notify',
      payload: { message: 'Hacked!' },
    });
    const forbiddenErr = await clientsA[0].waitFor(
      (m) => m.type === WS_EVENTS.ERROR && m.requestId === 'forged-notify'
    );
    assert.equal(forbiddenErr.code, WS_ERROR_CODES.FORBIDDEN);

    // Disconnect 1 participant -> onlineCount drops to 4
    clientsA[0].ws.close(1000, 'Done');
    const updatedCount = await hostA.waitFor(
      (m) => m.type === WS_EVENTS.PARTICIPANT_COUNT_UPDATED && m.payload.onlineCount === 4
    );
    assert.equal(updatedCount.payload.onlineCount, 4);
  } finally {
    await env.close();
  }
});

test('Participant reconnection replaces duplicate socket and restores Session state without double counting', async () => {
  const env = await createWsTestEnv();
  try {
    const sess = await createAndJoin(env.baseUrl, 'Reconnect Session', ['Maya']);
    const pToken = sess.participants[0].participantToken;

    const first = await connectWs(env.wsUrl);
    first.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'j1',
      payload: { sessionCode: sess.session.code, token: pToken },
    });
    await first.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);
    assert.equal(env.wsServer.connectionManager.getOnlineParticipantCount(sess.session.id), 1);

    // Reconnect with same token before closing first socket
    const second = await connectWs(env.wsUrl);
    second.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'j2',
      payload: { sessionCode: sess.session.code, token: pToken },
    });
    const join2 = await second.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);
    const state2 = await second.waitFor((m) => m.type === WS_EVENTS.SESSION_STATE);
    const closeCode = await first.waitForClose();

    assert.equal(closeCode, 4001);
    assert.equal(join2.payload.onlineCount, 1);
    assert.equal(state2.payload.session.code, sess.session.code);
    assert.equal(env.wsServer.connectionManager.getOnlineParticipantCount(sess.session.id), 1);
  } finally {
    await env.close();
  }
});

test('Rejects invalid auth, invalid JSON, unknown events, oversized payloads, and rate-limited bursts', async () => {
  const env = await createWsTestEnv({ rateLimitMax: 4, rateLimitWindowMs: 5_000 });
  try {
    const sess = await createAndJoin(env.baseUrl, 'Security Session', ['Alice']);

    // 1. Invalid token -> AUTH_FAILED + close
    const badAuth = await connectWs(env.wsUrl);
    badAuth.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'bad-1',
      payload: { sessionCode: sess.session.code, token: 'wrong-token-123456789' },
    });
    const authErr = await badAuth.waitFor((m) => m.type === WS_EVENTS.ERROR);
    assert.equal(authErr.code, WS_ERROR_CODES.AUTH_FAILED);
    await badAuth.waitForClose();

    // 2. Authenticated client tests invalid JSON, unknown event, and rate limit
    const client = await connectWs(env.wsUrl);
    client.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'ok-join',
      payload: { sessionCode: sess.session.code, token: sess.participants[0].participantToken },
    });
    await client.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);

    // Invalid JSON
    client.ws.send('{not-valid-json');
    const jsonErr = await client.waitFor((m) => m.type === WS_ERROR_CODES.ERROR || m.code === WS_ERROR_CODES.INVALID_JSON);
    assert.equal(jsonErr.code, WS_ERROR_CODES.INVALID_JSON);

    // Unknown event type
    client.send({ type: 'MYSTERY_EVENT', requestId: 'unk-1', payload: {} });
    const unkErr = await client.waitFor((m) => m.type === WS_EVENTS.ERROR && m.requestId === 'unk-1');
    assert.equal(unkErr.code, WS_ERROR_CODES.UNKNOWN_EVENT);

    // JSON PING -> PONG
    client.send({ type: WS_EVENTS.PING, requestId: 'ping-1', payload: { clientTime: 12345 } });
    const pong = await client.waitFor((m) => m.type === WS_EVENTS.PONG && m.requestId === 'ping-1');
    assert.equal(pong.payload.clientTime, 12345);

    // Rate limit trigger (> 4 messages in window)
    client.send({ type: WS_EVENTS.PING, requestId: 'ping-2', payload: {} });
    client.send({ type: WS_EVENTS.PING, requestId: 'ping-3', payload: {} });
    const rateErr = await client.waitFor((m) => m.type === WS_EVENTS.ERROR && m.code === WS_ERROR_CODES.RATE_LIMITED);
    assert.equal(rateErr.code, WS_ERROR_CODES.RATE_LIMITED);

    // 3. Oversized payload (> MAX_MESSAGE_BYTES) -> closed with 1009
    const bigClient = await connectWs(env.wsUrl);
    bigClient.ws.send(JSON.stringify({ type: 'PING', payload: { blob: 'x'.repeat(MAX_MESSAGE_BYTES + 500) } }));
    const bigClose = await bigClient.waitForClose();
    assert.equal(bigClose, 1009);
  } finally {
    await env.close();
  }
});

test('Heartbeat terminates unresponsive sockets and server shutdown cleans up active connections', async () => {
  const env = await createWsTestEnv({ heartbeatIntervalMs: 80 });
  try {
    const sess = await createAndJoin(env.baseUrl, 'Heartbeat Session', ['Bob']);

    // Unresponsive client (autoPong disabled)
    const staleWs = new WebSocket(env.wsUrl, { autoPong: false });
    await new Promise((resolve) => staleWs.once('open', resolve));
    staleWs.send(
      JSON.stringify({
        type: WS_EVENTS.JOIN_SESSION,
        requestId: 'hb-1',
        payload: { sessionCode: sess.session.code, token: sess.participants[0].participantToken },
      })
    );
    await new Promise((resolve) => {
      staleWs.on('message', (d) => {
        if (JSON.parse(d.toString()).type === WS_EVENTS.JOIN_SUCCESS) resolve();
      });
    });

    // Heartbeat interval should detect no pong and terminate staleWs
    const staleClosed = await new Promise((resolve) => staleWs.once('close', resolve));
    assert.ok(staleClosed);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(env.wsServer.getMetrics().activeSockets, 0);

    // Healthy client receives 1001 on graceful server shutdown
    const healthy = await connectWs(env.wsUrl);
    healthy.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'hb-2',
      payload: { sessionCode: sess.session.code, token: sess.participants[0].participantToken },
    });
    await healthy.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);

    const closePromise = healthy.waitForClose();
    await env.close();
    const code = await closePromise;
    assert.equal(code, 1001);
    assert.equal(env.wsServer.getMetrics().activeSockets, 0);
  } finally {
    await env.close();
  }
});
