import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  validateSubmitQuestionPayload,
  validateQaVotePayload,
  validateModerateQuestionPayload,
} from '../../server/src/validators/qa.validator.js';
import { createQaService } from '../../server/src/services/qa.service.js';

function createMemoryQaRepo() {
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
      return { ...q };
    },
    async listQuestionsBySession(sessionId, { includePending = false } = {}) {
      return questions
        .filter((q) => q.sessionId === sessionId && q.status !== 'deleted')
        .filter((q) => includePending || q.status !== 'pending')
        .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.upvoteCount - a.upvoteCount);
    },
    async findQuestionById(id) {
      const q = questions.find((q) => q.id === id);
      return q ? { ...q } : null;
    },
    async updateQuestionModeration(id, updates) {
      const q = questions.find((item) => item.id === id);
      if (!q) return null;
      if (updates.status !== undefined) q.status = updates.status;
      if (updates.isPinned !== undefined) q.isPinned = updates.isPinned;
      if (updates.answerText !== undefined) q.answerText = updates.answerText;
      if (updates.answeredAt !== undefined) q.answeredAt = updates.answeredAt;
      return { ...q };
    },
    async recordQaVoteTransactional({ questionId, participantId }) {
      const key = `${questionId}:${participantId}`;
      const q = questions.find((item) => item.id === questionId);
      if (votes.has(key)) {
        return { alreadyVoted: true, upvoteCount: q.upvoteCount };
      }
      votes.add(key);
      q.upvoteCount += 1;
      return { alreadyVoted: false, upvoteCount: q.upvoteCount };
    },
  };
}

test('qa.validator validates question length and moderation payloads', () => {
  assert.equal(validateSubmitQuestionPayload({ questionText: 'ab' }).ok, false);
  assert.equal(validateSubmitQuestionPayload({ questionText: 'x'.repeat(281) }).ok, false);
  const valid = validateSubmitQuestionPayload({ questionText: '  How does this work?  ', isAnonymous: false });
  assert.equal(valid.ok, true);
  assert.equal(valid.questionText, 'How does this work?');
  assert.equal(valid.isAnonymous, false);

  assert.equal(validateQaVotePayload({}).ok, false);
  assert.throws(() => validateModerateQuestionPayload({}), /At least one moderation field/);
  const mod = validateModerateQuestionPayload({ isPinned: true, status: 'answered', answerText: 'Done' });
  assert.equal(mod.isPinned, true);
  assert.equal(mod.status, 'answered');
  assert.equal(mod.answerText, 'Done');
});

test('qaService handles submission, moderation queue, one-vote-per-participant, and host moderation', async () => {
  const events = [];
  const session = { id: 'sess-1', code: 'CS-1010', status: 'open', qaModerationRequired: true };
  const participant = { id: 'part-1', sessionId: 'sess-1' };

  const qaService = createQaService({
    qaRepository: createMemoryQaRepo(),
    sessionRepository: {
      async findById(id) {
        return id === session.id ? session : null;
      },
      async findByCode(code) {
        return code === session.code ? session : null;
      },
    },
    participantRepository: {
      async findById(id) {
        return id === participant.id ? participant : null;
      },
    },
  });
  qaService.setBroadcaster((sessionId, event) => events.push({ sessionId, event }));

  const { question } = await qaService.submitQuestion('sess-1', 'part-1', {
    questionText: 'Will this be on the exam?',
    isAnonymous: true,
  });
  assert.equal(question.status, 'pending');
  assert.equal(events[0].event.type, 'QA_QUESTION_PENDING');
  assert.equal(events[0].event.targetRole, 'host');

  await assert.rejects(
    () => qaService.voteQuestion('sess-1', 'part-1', { questionId: question.id }),
    /not published/,
  );

  const approved = await qaService.moderateQuestion('sess-1', question.id, { status: 'published' });
  assert.equal(approved.status, 'published');
  assert.equal(events[1].event.type, 'QA_QUESTION_PUBLISHED');

  const vote1 = await qaService.voteQuestion('sess-1', 'part-1', { questionId: question.id });
  assert.equal(vote1.alreadyVoted, false);
  assert.equal(vote1.upvoteCount, 1);

  const vote2 = await qaService.voteQuestion('sess-1', 'part-1', { questionId: question.id });
  assert.equal(vote2.alreadyVoted, true);
  assert.equal(vote2.upvoteCount, 1);
});
