import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { WebSocket } from 'ws';
import { createRelayWsServer } from '../../server/src/sockets/wsServer.js';
import { WS_EVENTS } from '../../server/src/sockets/protocol.js';
import { createQaService } from '../../server/src/services/qa.service.js';
import { hashToken } from '../../server/src/utils/crypto.js';

function createInMemoryQaRepo() {
  const questions = [];
  const votes = new Set();
  return {
    async createQuestion({ sessionId, participantId, questionText, isAnonymous, status }) {
      const q = {
        id: crypto.randomUUID(),
        sessionId,
        participantId,
        questionText,
        isAnonymous,
        status,
        isPinned: false,
        answerText: '',
        upvoteCount: 0,
        createdAt: new Date().toISOString(),
        answeredAt: null,
      };
      questions.push(q);
      return q;
    },
    async listQuestionsBySession(sessionId, { includePending = false } = {}) {
      return questions
        .filter((q) => q.sessionId === sessionId && q.status !== 'deleted')
        .filter((q) => includePending || q.status !== 'pending');
    },
    async findQuestionById(id) {
      return questions.find((q) => q.id === id) || null;
    },
    async updateQuestionModeration(id, updates) {
      const q = questions.find((item) => item.id === id);
      if (!q) return null;
      Object.assign(q, updates);
      return { ...q };
    },
    async recordQaVoteTransactional({ questionId, participantId }) {
      const key = `${questionId}:${participantId}`;
      const q = questions.find((item) => item.id === questionId);
      if (votes.has(key)) return { alreadyVoted: true, upvoteCount: q.upvoteCount };
      votes.add(key);
      q.upvoteCount += 1;
      return { alreadyVoted: false, upvoteCount: q.upvoteCount };
    },
  };
}

function connectWs(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const queue = [];
    const waiters = [];
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      const waiterIdx = waiters.findIndex((w) => w.predicate(msg));
      if (waiterIdx >= 0) {
        const [waiter] = waiters.splice(waiterIdx, 1);
        waiter.resolve(msg);
      } else {
        queue.push(msg);
      }
    });
    ws.once('open', () => {
      resolve({
        ws,
        send(type, payload, requestId) {
          ws.send(JSON.stringify({ type, payload, requestId }));
        },
        waitFor(predicate, timeoutMs = 3000) {
          const idx = queue.findIndex(predicate);
          if (idx >= 0) return Promise.resolve(queue.splice(idx, 1)[0]);
          return new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error('Timed out waiting for WS message')), timeoutMs);
            waiters.push({
              predicate,
              resolve: (m) => {
                clearTimeout(timer);
                res(m);
              },
            });
          });
        },
      });
    });
    ws.once('error', reject);
  });
}

test('Live Q&A WebSocket flow broadcasts published questions and upvotes', async () => {
  const hostToken = crypto.randomBytes(16).toString('hex');
  const participantToken = crypto.randomBytes(16).toString('hex');
  const session = {
    id: crypto.randomUUID(),
    code: 'QA-9001',
    title: 'Live Q&A Test',
    status: 'active',
    qaModerationRequired: false,
    hostTokenHash: hashToken(hostToken),
  };
  const participant = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    displayName: 'Student A',
    tokenHash: hashToken(participantToken),
  };

  const qaService = createQaService({
    qaRepository: createInMemoryQaRepo(),
    sessionRepository: {
      async findById(id) {
        return id === session.id ? { ...session, status: 'open' } : null;
      },
      async findByCode(code) {
        return code === session.code ? { ...session, status: 'open' } : null;
      },
    },
    participantRepository: {
      async findById(id) {
        return id === participant.id ? participant : null;
      },
    },
  });

  const server = http.createServer();
  const wsServer = createRelayWsServer({
    httpServer: server,
    qaService,
    repos: {
      async findSessionByIdWithAuth(id) {
        return id === session.id ? session : null;
      },
      async findSessionByCode(code) {
        return code === session.code ? session : null;
      },
      async findParticipantBySessionAndTokenHash(sessId, tHash) {
        return sessId === session.id && tHash === participant.tokenHash ? participant : null;
      },
      async touchParticipantLastSeen() {
        return participant;
      },
    },
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const hostClient = await connectWs(port);
  const studentClient = await connectWs(port);

  try {
    hostClient.send(WS_EVENTS.JOIN_SESSION, { sessionId: session.id, token: hostToken }, 'h-join');
    await hostClient.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);

    studentClient.send(WS_EVENTS.JOIN_SESSION, { sessionCode: session.code, token: participantToken }, 's-join');
    await studentClient.waitFor((m) => m.type === WS_EVENTS.JOIN_SUCCESS);

    studentClient.send(
      WS_EVENTS.QA_SUBMIT_QUESTION,
      { questionText: 'Can we review the architecture?', isAnonymous: false },
      'q-sub-1',
    );

    const publishedOnHost = await hostClient.waitFor((m) => m.type === WS_EVENTS.QA_QUESTION_PUBLISHED);
    const qId = publishedOnHost.payload.question.id;
    assert.equal(publishedOnHost.payload.question.questionText, 'Can we review the architecture?');

    studentClient.send(WS_EVENTS.QA_VOTE, { questionId: qId }, 'q-vote-1');
    const voteOnHost = await hostClient.waitFor((m) => m.type === WS_EVENTS.QA_VOTE_UPDATED);
    assert.equal(voteOnHost.payload.questionId, qId);
    assert.equal(voteOnHost.payload.upvoteCount, 1);
  } finally {
    hostClient.ws.close();
    studentClient.ws.close();
    await wsServer.shutdown();
    await new Promise((resolve) => server.close(resolve));
  }
});
