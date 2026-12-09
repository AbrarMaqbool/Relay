import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateJoinSessionPayload,
  validateSessionCodeParam,
} from '../../server/src/validators/participant.validator.js';
import { resolveJoinLinks } from '../../server/src/utils/network.js';
import { createQrService } from '../../server/src/services/qr.service.js';

test('validateSessionCodeParam normalizes uppercase codes and rejects invalid formats', () => {
  assert.equal(validateSessionCodeParam(' cs-4029 '), 'CS-4029');
  assert.throws(() => validateSessionCodeParam('ab'), /VALIDATION_ERROR|Session code/);
  assert.throws(() => validateSessionCodeParam('BAD$CODE'), /VALIDATION_ERROR|Session code/);
});

test('validateJoinSessionPayload trims displayName and validates bounds', () => {
  const clean = validateJoinSessionPayload({ displayName: '  Maya Lin  ' });
  assert.equal(clean.displayName, 'Maya Lin');
  assert.equal(clean.reconnectToken, '');

  const anon = validateJoinSessionPayload({ displayName: '   ' });
  assert.equal(anon.displayName, null);

  assert.throws(
    () => validateJoinSessionPayload({ displayName: 'x'.repeat(81) }),
    (err) => err.code === 'VALIDATION_ERROR' && Boolean(err.details?.fields?.displayName)
  );
});

test('resolveJoinLinks respects PUBLIC_BASE_URL and derives request Host in LAN mode', () => {
  const internet = resolveJoinLinks({
    sessionCode: 'K7M-4P9',
    publicBaseUrl: 'https://relay.university.edu/',
    reqProtocol: 'http',
    reqHost: 'localhost:3000',
  });
  assert.equal(internet.joinUrl, 'https://relay.university.edu/participant/join.html?code=K7M-4P9');
  assert.equal(internet.lanJoinUrl, null);

  const lan = resolveJoinLinks({
    sessionCode: 'K7M-4P9',
    publicBaseUrl: '',
    reqProtocol: 'http',
    reqHost: '192.168.1.42:3000',
  });
  assert.equal(lan.joinUrl, 'http://192.168.1.42:3000/participant/join.html?code=K7M-4P9');
});

test('createQrService generates valid SVG and PNG data URL QR codes', async () => {
  const qrService = createQrService({
    appConfig: { publicBaseUrl: 'https://relay.example.com', port: 3000 },
  });
  const qr = await qrService.generateSessionQr({ sessionCode: 'CS-4029' });
  assert.equal(qr.code, 'CS-4029');
  assert.equal(qr.joinUrl, 'https://relay.example.com/participant/join.html?code=CS-4029');
  assert.ok(qr.qrSvg.includes('<svg'));
  assert.ok(qr.qrDataUrl.startsWith('data:image/png;base64,'));
});
