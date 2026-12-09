import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { createApp } from '../../server/src/app.js';
import { createAnalyticsService } from '../../server/src/services/analytics.service.js';
import { hashToken } from '../../server/src/utils/crypto.js';

test('Analytics and CSV export endpoints enforce host auth and session isolation', async () => {
  const hostToken1 = 'host-token-1';
  const session1 = {
    id: crypto.randomUUID(),
    code: 'ANL-101',
    title: 'Analytics 1',
    status: 'active',
    hostTokenHash: hashToken(hostToken1),
  };
  const session2 = {
    id: crypto.randomUUID(),
    code: 'ANL-202',
    title: 'Analytics 2',
    status: 'active',
    hostTokenHash: hashToken('host-token-2'),
  };

  const analyticsService = createAnalyticsService({
    sessionRepository: {
      async findById(id) {
        if (id === session1.id) return session1;
        if (id === session2.id) return session2;
        return null;
      },
    },
    analyticsRepository: {
      async getSessionSummaryCounts() {
        return {
          totalParticipants: 2,
          totalPolls: 1,
          completedPolls: 1,
          totalPollResponses: 2,
          totalQuestions: 1,
          answeredQuestions: 0,
          pendingQuestions: 0,
          publishedQuestions: 1,
        };
      },
      async getPollAnalyticsBySession() {
        return [];
      },
      async getQaAnalyticsBySession() {
        return [];
      },
    },
  });

  const requireHostAuth = async (req, res, next) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const target = req.params.id === session1.id ? session1 : req.params.id === session2.id ? session2 : null;
    if (!target || hashToken(token) !== target.hostTokenHash) {
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } });
    }
    next();
  };

  const app = createApp({ analyticsService, requireHostAuth });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const unauth = await fetch(`${baseUrl}/api/sessions/${session1.id}/results`);
    assert.equal(unauth.status, 401);

    const crossSession = await fetch(`${baseUrl}/api/sessions/${session2.id}/export`, {
      headers: { Authorization: `Bearer ${hostToken1}` },
    });
    assert.equal(crossSession.status, 401);

    const okResults = await fetch(`${baseUrl}/api/sessions/${session1.id}/results`, {
      headers: { Authorization: `Bearer ${hostToken1}` },
    });
    assert.equal(okResults.status, 200);
    const json = await okResults.json();
    assert.equal(json.summary.totalParticipants, 2);

    const okCsv = await fetch(`${baseUrl}/api/sessions/${session1.id}/export`, {
      headers: { Authorization: `Bearer ${hostToken1}` },
    });
    assert.equal(okCsv.status, 200);
    assert.match(okCsv.headers.get('content-type'), /text\/csv/);
    assert.match(okCsv.headers.get('content-disposition'), /relay-ANL-101-results\.csv/);
    const csvText = await okCsv.text();
    assert.match(csvText, /RecordType,SessionCode/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
