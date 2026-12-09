import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateHostToken,
  generateSessionCode,
  hashToken,
  isValidUuid,
  verifyTokenHash,
} from '../../server/src/utils/crypto.js';
import {
  validateCreateSessionPayload,
  validateLookupSessionsPayload,
  validateUpdateSettingsPayload,
} from '../../server/src/validators/session.validator.js';
import {
  canTransitionSessionStatus,
  createSessionService,
} from '../../server/src/services/session.service.js';

test('generateHostToken and verifyTokenHash verify valid tokens in constant time', () => {
  const token = generateHostToken();
  assert.ok(token.length >= 32);
  const hash = hashToken(token);
  assert.equal(hash.length, 64);
  assert.equal(verifyTokenHash(token, hash), true);
  assert.equal(verifyTokenHash(`${token}-tampered`, hash), false);
  assert.equal(verifyTokenHash('', hash), false);
});

test('generateSessionCode produces XXX-XXX codes from unambiguous alphabet', () => {
  const code = generateSessionCode();
  assert.match(code, /^[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
});

test('isValidUuid validates UUIDs strictly', () => {
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
  assert.equal(isValidUuid('12345'), false);
});

test('validateCreateSessionPayload accepts valid input and rejects invalid fields', () => {
  const valid = validateCreateSessionPayload({
    title: '  CS-301: TCP Congestion Control  ',
    sessionMode: 'polls_and_qa',
    allowAnonymousJoining: true,
    showResultsAutomatically: false,
    status: 'active',
  });
  assert.equal(valid.title, 'CS-301: TCP Congestion Control');
  assert.equal(valid.status, 'active');

  assert.throws(
    () => validateCreateSessionPayload({ title: 'ab' }),
    (err) => err.code === 'VALIDATION_ERROR' && Boolean(err.details?.fields?.title)
  );

  assert.throws(
    () => validateCreateSessionPayload({ title: 'Valid Title', sessionMode: 'invalid_mode' }),
    (err) => err.code === 'VALIDATION_ERROR' && Boolean(err.details?.fields?.sessionMode)
  );

  assert.throws(
    () => validateCreateSessionPayload({ title: 'Valid Title', allowAnonymousJoining: 'yes' }),
    (err) => err.code === 'VALIDATION_ERROR' && Boolean(err.details?.fields?.allowAnonymousJoining)
  );
});

test('validateLookupSessionsPayload and validateUpdateSettingsPayload enforce rules', () => {
  assert.throws(() => validateLookupSessionsPayload({ tokens: 'bad' }), /VALIDATION_ERROR|tokens/);
  assert.throws(() => validateUpdateSettingsPayload({}), /At least one updatable setting/);
  const updates = validateUpdateSettingsPayload({ status: 'completed', allowAnonymousJoining: false });
  assert.equal(updates.status, 'completed');
  assert.equal(updates.allowAnonymousJoining, false);
});

test('createSessionService retries on PostgreSQL unique code collision (23505)', async () => {
  let attempts = 0;
  const codes = ['AAA-111', 'AAA-111', 'BBB-222'];
  const svc = createSessionService({
    codeGenerator: () => codes[attempts],
    repo: {
      async insertSession(row) {
        attempts += 1;
        if (attempts < 3) {
          const err = new Error('duplicate key');
          err.code = '23505';
          err.constraint = 'uq_sessions_code';
          throw err;
        }
        return {
          id: '550e8400-e29b-41d4-a716-446655440001',
          code: row.code,
          title: row.title,
          status: row.status,
        };
      },
      async findSessionsByTokenHashes() { return []; },
      async updateSessionSettings() { return null; },
    },
  });

  const result = await svc.createSession({
    title: 'Collision Retry Test',
    description: null,
    sessionMode: 'polls_and_qa',
    allowAnonymousJoining: true,
    showResultsAutomatically: false,
    status: 'draft',
  });

  assert.equal(attempts, 3);
  assert.equal(result.session.code, 'BBB-222');
  assert.ok(result.hostToken);
});

test('createSessionService throws 503 CODE_GENERATION_FAILED when all retries collide', async () => {
  const svc = createSessionService({
    codeGenerator: () => 'DUP-999',
    repo: {
      async insertSession() {
        const err = new Error('duplicate key');
        err.code = '23505';
        err.constraint = 'uq_sessions_code';
        throw err;
      },
      async findSessionsByTokenHashes() { return []; },
      async updateSessionSettings() { return null; },
    },
  });

  await assert.rejects(
    () =>
      svc.createSession({
        title: 'Exhausted Retries',
        description: null,
        sessionMode: 'polls_and_qa',
        allowAnonymousJoining: true,
        showResultsAutomatically: false,
        status: 'draft',
      }),
    (err) => err.statusCode === 503 && err.code === 'CODE_GENERATION_FAILED'
  );
});

test('canTransitionSessionStatus permits valid lifecycle transitions and blocks active->draft', () => {
  assert.equal(canTransitionSessionStatus('draft', 'active'), true);
  assert.equal(canTransitionSessionStatus('active', 'completed'), true);
  assert.equal(canTransitionSessionStatus('closed', 'active'), true);
  assert.equal(canTransitionSessionStatus('completed', 'active'), true);
  assert.equal(canTransitionSessionStatus('active', 'draft'), false);
});
