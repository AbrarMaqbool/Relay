import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCreatePollPayload,
  validateSubmitResponsePayload,
  validateUpdatePollPayload,
} from '../../server/src/validators/poll.validator.js';
import { sanitizePollForParticipant } from '../../server/src/services/poll.service.js';

test('validateCreatePollPayload validates question, options count (2-6), and correctOptionIndex', () => {
  const valid = validateCreatePollPayload({
    questionText: '  Which protocol is connectionless? ',
    options: ['TCP', 'UDP', 'SCTP'],
    correctAnswerEnabled: true,
    correctOptionIndex: 1,
    responseTimerSeconds: 60,
    anonymousResponses: true,
  });

  assert.equal(valid.questionText, 'Which protocol is connectionless?');
  assert.deepEqual(valid.options, ['TCP', 'UDP', 'SCTP']);
  assert.equal(valid.correctOptionIndex, 1);

  assert.throws(
    () => validateCreatePollPayload({ questionText: 'Too few?', options: ['Only One'] }),
    (err) => err.code === 'VALIDATION_ERROR' && Boolean(err.details?.fields?.options)
  );

  assert.throws(
    () =>
      validateCreatePollPayload({
        questionText: 'Bad index?',
        options: ['A', 'B'],
        correctAnswerEnabled: true,
        correctOptionIndex: 5,
      }),
    (err) => err.code === 'VALIDATION_ERROR' && Boolean(err.details?.fields?.correctOptionIndex)
  );
});

test('validateUpdatePollPayload and validateSubmitResponsePayload enforce types and UUIDs', () => {
  assert.throws(() => validateUpdatePollPayload({}), /No valid Poll fields|VALIDATION_ERROR/);
  const upd = validateUpdatePollPayload({ questionText: 'Updated question text' });
  assert.equal(upd.questionText, 'Updated question text');

  assert.equal(validateSubmitResponsePayload({ pollId: 'bad', optionId: 'bad' }).ok, false);
  const ok = validateSubmitResponsePayload({
    pollId: '550e8400-e29b-41d4-a716-446655440000',
    optionId: '550e8400-e29b-41d4-a716-446655440001',
  });
  assert.equal(ok.ok, true);
});

test('sanitizePollForParticipant hides correctOptionId and results until permitted', () => {
  const fullPoll = {
    id: 'p1',
    sessionId: 's1',
    questionText: 'Q?',
    status: 'published',
    correctAnswerEnabled: true,
    correctOptionId: 'opt-2',
    responseTimerSeconds: 60,
    anonymousResponses: true,
    options: [{ id: 'opt-1', optionText: 'A' }, { id: 'opt-2', optionText: 'B' }],
    totalResponses: 10,
    results: [{ optionId: 'opt-1', count: 3, percentage: 30 }],
  };

  const hidden = sanitizePollForParticipant(fullPoll, { includeResults: false, includeCorrect: false });
  assert.equal(hidden.correctOptionId, null);
  assert.equal(hidden.results, undefined);

  const withResults = sanitizePollForParticipant(fullPoll, { includeResults: true, includeCorrect: false });
  assert.equal(withResults.correctOptionId, null);
  assert.equal(withResults.totalResponses, 10);

  const revealed = sanitizePollForParticipant(fullPoll, { includeResults: true, includeCorrect: true });
  assert.equal(revealed.correctOptionId, 'opt-2');
});
