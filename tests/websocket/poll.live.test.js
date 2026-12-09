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
import { createPollService } from '../../server/src/services/poll.service.js';
import { createQrService } from '../../server/src/services/qr.service.js';
import { createHostAuthMiddleware } from '../../server/src/middleware/hostAuth.js';
import { createRelayWsServer } from '../../server/src/sockets/wsServer.js';
import { WS_ERROR_CODES, WS_EVENTS } from '../../server/src/sockets/protocol.js';

function createFullInMemoryStore() {
  const sessions = new Map();
  const participants = new Map();
  const polls = new Map();
  const responses = new Map(); // key: `${pollId}:${participantId}` -> optionId

  function computePollView(poll) {
    const counts = new Map();
    let totalResponses = 0;
    for (const [key, optId] of responses.entries()) {
      if (key.startsWith(`${poll.id}:`)) {
        totalResponses += 1;
        counts.set(optId, (counts.get(optId) || 0) + 1);
      }
    }
    const results = poll.options.map((opt) => {
      const count = counts.get(opt.id) || 0;
      const percentage = totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0;
      return {
        optionId: opt.id,
        letter: opt.letter,
        optionText: opt.optionText,
        count,
        percentage,
      };
    });
    return { ...structuredClone(poll), totalResponses, results };
  }

  return {
    async insertSession(data) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const rec = { ...data, id, createdAt: now, updatedAt: now, startedAt: now, endedAt: null };
      sessions.set(id, rec);
      const { hostTokenHash: _h, ...pub } = rec;
      return pub;
    },
    async findSessionByIdWithAuth(id) { return sessions.get(id) || null; },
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
    async touchParticipantLastSeen(id) { return participants.get(id) || null; },

    async createPollWithOptions(input) {
      const id = crypto.randomUUID();
      const options = input.options.map((text, idx) => ({
        id: crypto.randomUUID(),
        pollId: id,
        optionText: text,
        displayOrder: idx,
        letter: String.fromCharCode(65 + idx),
      }));
      const correctOptionId =
        input.correctAnswerEnabled && input.correctOptionIndex !== null
          ? options[input.correctOptionIndex]?.id || null
          : null;
      const poll = {
        id,
        sessionId: input.sessionId,
        questionText: input.questionText,
        status: 'draft',
        correctAnswerEnabled: input.correctAnswerEnabled,
        correctOptionId,
        responseTimerSeconds: input.responseTimerSeconds,
        anonymousResponses: input.anonymousResponses,
        publishedAt: null,
        closedAt: null,
        createdAt: new Date().toISOString(),
        options,
      };
      polls.set(id, poll);
      return computePollView(poll);
    },
    async listPollsBySession(sessionId) {
      return [...polls.values()]
        .filter((p) => p.sessionId === sessionId)
        .map(computePollView);
    },
    async findPollById(pollId) {
      const p = polls.get(pollId);
      return p ? computePollView(p) : null;
    },
    async updateDraftPoll(pollId, updates) {
      const p = polls.get(pollId);
      if (!p) return null;
      if (updates.questionText !== undefined) p.questionText = updates.questionText;
      if (updates.options) {
        p.options = updates.options.map((text, idx) => ({
          id: crypto.randomUUID(),
          pollId: p.id,
          optionText: text,
          displayOrder: idx,
          letter: String.fromCharCode(65 + idx),
        }));
      }
      if (updates.correctAnswerEnabled !== undefined) p.correctAnswerEnabled = updates.correctAnswerEnabled;
      if (!p.correctAnswerEnabled) p.correctOptionId = null;
      else if (updates.correctOptionIndex !== undefined && p.options[updates.correctOptionIndex]) {
        p.correctOptionId = p.options[updates.correctOptionIndex].id;
      }
      return computePollView(p);
    },
    async updatePollStatus(pollId, status) {
      const p = polls.get(pollId);
      if (!p) return null;
      p.status = status;
      if (status === 'published') p.publishedAt = new Date().toISOString();
      if (status === 'closed') p.closedAt = new Date().toISOString();
      return computePollView(p);
    },
    async recordPollResponseTransactional({ pollId, participantId, optionId }) {
      const p = polls.get(pollId);
      if (!p) return { status: 'POLL_NOT_FOUND' };
      if (p.status !== 'published') return { status: 'POLL_CLOSED' };
      if (!p.options.some((o) => o.id === optionId)) return { status: 'INVALID_OPTION' };
      const key = `${pollId}:${participantId}`;
      if (responses.has(key)) return { status: 'ALREADY_SUBMITTED' };
      responses.set(key, optionId);
      return { status: 'RECORDED', poll: computePollView(p) };
    },
    async findParticipantResponseOption(pollId, participantId) {
      return responses.get(`${pollId}:${participantId}`) || null;
    },
  };
}

async function setupPollEnv() {
  const store = createFullInMemoryStore();
  const appConfig = loadConfig({ NODE_ENV: 'test' });
  const pollService = createPollService({ repo: store });
  const app = createApp({
    appConfig,
    healthService: createHealthService({ appConfig }),
    sessionService: createSessionService({ repo: store }),
    participantService: createParticipantService({ repo: store }),
    pollService,
    qrService: createQrService({ appConfig }),
    requireHostAuth: createHostAuthMiddleware({ findById: store.findSessionByIdWithAuth }),
  });

  const httpServer = http.createServer(app);
  const wsServer = createRelayWsServer({ httpServer, appConfig, repos: store, pollService });
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    wsUrl: `ws://127.0.0.1:${port}/ws`,
    async close() {
      pollService.shutdownTimers();
      await wsServer.shutdown();
      await new Promise((resolve) => httpServer.close(resolve));
    },
  };
}

function connectClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const messages = [];
    const waiters = [];
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      messages.push(msg);
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        if (waiters[i].pred(msg)) {
          const w = waiters.splice(i, 1)[0];
          w.res(msg);
        }
      }
    });
    ws.on('open', () => {
      resolve({
        ws,
        messages,
        send(obj) { ws.send(JSON.stringify(obj)); },
        waitFor(pred, timeoutMs = 2000) {
          const hit = messages.find(pred);
          if (hit) return Promise.resolve(hit);
          return new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error('WS timeout')), timeoutMs);
            waiters.push({ pred, res: (m) => { clearTimeout(t); res(m); } });
          });
        },
      });
    });
    ws.on('error', reject);
  });
}

test('End-to-end Poll lifecycle: create, edit draft, launch, 5 concurrent votes, results visibility, close, reveal', async () => {
  const env = await setupPollEnv();
  try {
    // Create Session A (showResultsAutomatically: false) and Session B
    const sessA = await (await fetch(`${env.baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Session A', showResultsAutomatically: false, status: 'active' }),
    })).json();

    const sessB = await (await fetch(`${env.baseUrl}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Session B', status: 'active' }),
    })).json();

    // Join 5 participants to Session A and 1 to Session B
    const pTokensA = [];
    for (let i = 1; i <= 5; i += 1) {
      const p = await (await fetch(`${env.baseUrl}/api/sessions/${sessA.session.code}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: `Student ${i}` }),
      })).json();
      pTokensA.push(p.participantToken);
    }
    const pTokenB = (await (await fetch(`${env.baseUrl}/api/sessions/${sessB.session.code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Other' }),
    })).json()).participantToken;

    // Host creates and edits a draft Poll
    const badPoll = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessA.hostToken}` },
      body: JSON.stringify({ questionText: 'Q?', options: ['OnlyOne'] }),
    });
    assert.equal(badPoll.status, 400);

    // Participant cannot create Poll -> 403
    const pCreate = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pTokensA[0]}` },
      body: JSON.stringify({ questionText: 'Unauthorized', options: ['A', 'B'] }),
    });
    assert.equal(pCreate.status, 403);

    const createdPollRes = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessA.hostToken}` },
      body: JSON.stringify({
        questionText: 'Initial question?',
        options: ['TCP', 'UDP'],
        correctAnswerEnabled: true,
        correctOptionIndex: 0,
      }),
    });
    assert.equal(createdPollRes.status, 201);
    const { poll: draftPoll } = await createdPollRes.json();

    const editedRes = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls/${draftPoll.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessA.hostToken}` },
      body: JSON.stringify({ questionText: 'Which protocol is reliable?' }),
    });
    assert.equal(editedRes.status, 200);
    const { poll } = await editedRes.json();
    assert.equal(poll.questionText, 'Which protocol is reliable?');

    // Connect Host A, 5 Participants A, and 1 Participant B via WebSocket
    const hostWs = await connectClient(env.wsUrl);
    hostWs.send({ type: WS_EVENTS.JOIN_SESSION, requestId: 'h1', payload: { sessionId: sessA.session.id, token: sessA.hostToken } });
    await hostWs.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);

    const pWsList = await Promise.all(
      pTokensA.map(async (tok, idx) => {
        const c = await connectClient(env.wsUrl);
        c.send({ type: WS_EVENTS.JOIN_SESSION, requestId: `p${idx}`, payload: { sessionCode: sessA.session.code, token: tok } });
        await c.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);
        return c;
      })
    );

    const bWs = await connectClient(env.wsUrl);
    bWs.send({ type: WS_EVENTS.JOIN_SESSION, requestId: 'pb', payload: { sessionCode: sessB.session.code, token: pTokenB } });
    await bWs.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);

    // Host publishes Poll -> Session A receives POLL_PUBLISHED without correctOptionId; Session B gets nothing
    const pubRes = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls/${poll.id}/publish`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessA.hostToken}` },
    });
    assert.equal(pubRes.status, 200);

    const pPublished = await Promise.all(pWsList.map((c) => c.waitFor((m) => m.type === WS_EVENTS.POLL_PUBLISHED)));
    assert.equal(pPublished[0].payload.poll.correctOptionId, null);

    // Editing a published Poll is blocked -> 409 POLL_NOT_EDITABLE
    const editPub = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls/${poll.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessA.hostToken}` },
      body: JSON.stringify({ questionText: 'Too late' }),
    });
    assert.equal(editPub.status, 409);

    // 5 Participants submit simultaneously (4 pick opt[0], 1 picks opt[1])
    await Promise.all(
      pWsList.map((c, idx) => {
        const optId = idx < 4 ? poll.options[0].id : poll.options[1].id;
        c.send({
          type: WS_EVENTS.POLL_SUBMIT_RESPONSE,
          requestId: `vote-${idx}`,
          payload: { pollId: poll.id, optionId: optId },
        });
        return c.waitFor((m) => m.type === WS_EVENTS.ACK && m.requestId === `vote-${idx}`);
      })
    );

    // Host receives live POLL_RESULTS_UPDATED with responseCount === 5 (80% / 20%)
    const hostResults = await hostWs.waitFor(
      (m) => m.type === WS_EVENTS.POLL_RESULTS_UPDATED && m.payload.responseCount === 5
    );
    assert.equal(hostResults.payload.results[0].count, 4);
    assert.equal(hostResults.payload.results[0].percentage, 80);

    // Because showResultsAutomatically is false, Participants did NOT receive POLL_RESULTS_UPDATED
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(pWsList[0].messages.some((m) => m.type === WS_EVENTS.POLL_RESULTS_UPDATED), false);
    assert.equal(bWs.messages.some((m) => m.type === WS_EVENTS.POLL_PUBLISHED), false);

    // Duplicate vote rejected -> ALREADY_SUBMITTED
    pWsList[0].send({
      type: WS_EVENTS.POLL_SUBMIT_RESPONSE,
      requestId: 'dup-vote',
      payload: { pollId: poll.id, optionId: poll.options[1].id },
    });
    const dupErr = await pWsList[0].waitFor((m) => m.type === WS_EVENTS.ERROR && m.requestId === 'dup-vote');
    assert.equal(dupErr.code, WS_ERROR_CODES.ALREADY_SUBMITTED);

    // Reconnecting Participant receives activePoll & myResponseOptionId in SESSION_STATE
    const p0Reconnect = await connectClient(env.wsUrl);
    p0Reconnect.send({
      type: WS_EVENTS.JOIN_SESSION,
      requestId: 'p0-rec',
      payload: { sessionCode: sessA.session.code, token: pTokensA[0] },
    });
    const recState = await p0Reconnect.waitFor((m) => m.type === WS_EVENTS.SESSION_STATE);
    assert.equal(recState.payload.myResponseOptionId, poll.options[0].id);

    // Host closes Poll -> Participants receive POLL_CLOSED; late vote rejected with POLL_CLOSED
    const closeRes = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls/${poll.id}/close`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessA.hostToken}` },
    });
    assert.equal(closeRes.status, 200);
    await p0Reconnect.waitFor((m) => m.type === WS_EVENTS.POLL_CLOSED);

    p0Reconnect.send({
      type: WS_EVENTS.POLL_SUBMIT_RESPONSE,
      requestId: 'late-vote',
      payload: { pollId: poll.id, optionId: poll.options[0].id },
    });
    const closedErr = await p0Reconnect.waitFor((m) => m.type === WS_EVENTS.ERROR && m.requestId === 'late-vote');
    assert.equal(closedErr.code, WS_ERROR_CODES.POLL_CLOSED);

    // Host reveals correct answer -> Participants receive POLL_CORRECT_ANSWER_REVEALED
    const revRes = await fetch(`${env.baseUrl}/api/sessions/${sessA.session.id}/polls/${poll.id}/reveal`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessA.hostToken}` },
    });
    assert.equal(revRes.status, 200);
    const revEvt = await p0Reconnect.waitFor((m) => m.type === WS_EVENTS.POLL_CORRECT_ANSWER_REVEALED);
    assert.equal(revEvt.payload.correctOptionId, poll.options[0].id);
  } finally {
    await env.close();
  }
});
