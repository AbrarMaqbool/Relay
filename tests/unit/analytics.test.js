import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCsvCell, buildCsvDocument } from '../../server/src/utils/csv.js';
import { createAnalyticsService } from '../../server/src/services/analytics.service.js';

test('csv.js escapes commas, quotes, newlines, and prevents formula injection', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('+123'), "'+123");
  assert.equal(sanitizeCsvCell('-cmd'), "'-cmd");
  assert.equal(sanitizeCsvCell('@evil'), "'@evil");
  assert.equal(sanitizeCsvCell('hello, "world"'), '"hello, ""world"""');
  assert.equal(sanitizeCsvCell('line1\nline2'), '"line1\nline2"');

  const doc = buildCsvDocument(['A', 'B'], [['=1+1', 'ok, now']]);
  assert.equal(doc, "A,B\r\n'=1+1,\"ok, now\"\r\n");
});

test('analyticsService handles empty sessions and multi-poll/Q&A aggregation', async () => {
  const emptySession = { id: 's-empty', code: 'EMP-001', title: 'Empty', status: 'draft' };
  const activeSession = { id: 's-1', code: 'ACT-101', title: 'Active', status: 'active' };

  const analyticsService = createAnalyticsService({
    sessionRepository: {
      async findById(id) {
        if (id === emptySession.id) return emptySession;
        if (id === activeSession.id) return activeSession;
        return null;
      },
    },
    analyticsRepository: {
      async getSessionSummaryCounts(id) {
        if (id === emptySession.id) {
          return {
            totalParticipants: 0,
            totalPolls: 0,
            completedPolls: 0,
            totalPollResponses: 0,
            totalQuestions: 0,
            answeredQuestions: 0,
            pendingQuestions: 0,
            publishedQuestions: 0,
          };
        }
        return {
          totalParticipants: 4,
          totalPolls: 2,
          completedPolls: 1,
          totalPollResponses: 6,
          totalQuestions: 2,
          answeredQuestions: 1,
          pendingQuestions: 0,
          publishedQuestions: 1,
        };
      },
      async getPollAnalyticsBySession(id) {
        if (id === emptySession.id) return [];
        return [
          {
            id: 'p-1',
            questionText: 'Q1',
            status: 'closed',
            totalResponses: 4,
            options: [
              { id: 'o-1', optionText: 'Yes', voteCount: 3, percentage: 75, isCorrect: true },
              { id: 'o-2', optionText: 'No', voteCount: 1, percentage: 25, isCorrect: false },
            ],
          },
          {
            id: 'p-2',
            questionText: 'Q2',
            status: 'published',
            totalResponses: 0,
            options: [{ id: 'o-3', optionText: 'A', voteCount: 0, percentage: 0, isCorrect: false }],
          },
        ];
      },
      async getQaAnalyticsBySession(id) {
        if (id === emptySession.id) return [];
        return [
          {
            id: 'q-1',
            questionText: '=1+1?',
            isAnonymous: true,
            authorLabel: 'Anonymous',
            status: 'answered',
            isPinned: true,
            answerText: '2',
            upvoteCount: 5,
          },
        ];
      },
    },
  });

  const emptyRes = await analyticsService.getSessionResults('s-empty');
  assert.equal(emptyRes.summary.participationRate, 0);
  assert.equal(emptyRes.polls.length, 0);
  assert.equal(emptyRes.qa.totalQuestions, 0);

  const res = await analyticsService.getSessionResults('s-1');
  assert.equal(res.summary.participationRate, 75);
  assert.equal(res.polls[0].responseRate, 100);
  assert.equal(res.polls[1].responseRate, 0);
  assert.equal(res.qa.unansweredQuestions, 1);

  const { filename, csv } = await analyticsService.exportSessionCsv('s-1');
  assert.equal(filename, 'relay-ACT-101-results.csv');
  assert.match(csv, /'=1\+1\?/);
  assert.match(csv, /Anonymous/);
});
