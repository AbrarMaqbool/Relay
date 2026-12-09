import { isValidUuid } from '../utils/crypto.js';
import { MAX_MESSAGE_BYTES, WS_ERROR_CODES } from './protocol.js';

export function parseAndValidateEnvelope(rawData) {
  const byteLength = Buffer.isBuffer(rawData)
    ? rawData.byteLength
    : Buffer.byteLength(String(rawData || ''), 'utf8');

  if (byteLength > MAX_MESSAGE_BYTES) {
    return {
      ok: false,
      code: WS_ERROR_CODES.MESSAGE_TOO_LARGE,
      message: `Message exceeds ${MAX_MESSAGE_BYTES} byte limit.`,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(String(rawData));
  } catch {
    return {
      ok: false,
      code: WS_ERROR_CODES.INVALID_JSON,
      message: 'Message must be valid JSON.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      code: WS_ERROR_CODES.INVALID_ENVELOPE,
      message: 'Message envelope must be a JSON object.',
    };
  }

  if (typeof parsed.type !== 'string' || !parsed.type.trim() || parsed.type.length > 64) {
    return {
      ok: false,
      code: WS_ERROR_CODES.INVALID_ENVELOPE,
      message: 'Message "type" must be a non-empty string.',
    };
  }

  if (parsed.requestId !== undefined && parsed.requestId !== null) {
    if (typeof parsed.requestId !== 'string' || parsed.requestId.length > 128) {
      return {
        ok: false,
        requestId: null,
        code: WS_ERROR_CODES.INVALID_ENVELOPE,
        message: 'Message "requestId" must be a string up to 128 characters.',
      };
    }
  }

  if (
    parsed.payload !== undefined &&
    (parsed.payload === null || typeof parsed.payload !== 'object' || Array.isArray(parsed.payload))
  ) {
    return {
      ok: false,
      requestId: parsed.requestId || null,
      code: WS_ERROR_CODES.INVALID_ENVELOPE,
      message: 'Message "payload" must be a JSON object.',
    };
  }

  return {
    ok: true,
    envelope: {
      type: parsed.type.trim(),
      requestId: parsed.requestId || null,
      payload: parsed.payload || {},
    },
  };
}

export function validateJoinPayload(payload) {
  const token = typeof payload.token === 'string' ? payload.token.trim() : '';
  if (token.length < 10 || token.length > 256) {
    return { ok: false, message: 'Valid authentication token is required.' };
  }

  const sessionId = typeof payload.sessionId === 'string' ? payload.sessionId.trim() : '';
  const sessionCode =
    typeof payload.sessionCode === 'string' ? payload.sessionCode.trim().toUpperCase() : '';

  if (!sessionId && !sessionCode) {
    return { ok: false, message: 'Either sessionId or sessionCode is required.' };
  }

  if (sessionId && !isValidUuid(sessionId)) {
    return { ok: false, message: 'Invalid sessionId format.' };
  }

  if (sessionCode && (sessionCode.length < 3 || sessionCode.length > 16 || !/^[A-Z0-9-]+$/.test(sessionCode))) {
    return { ok: false, message: 'Invalid sessionCode format.' };
  }

  return { ok: true, token, sessionId, sessionCode };
}

export function validateNotificationPayload(payload) {
  const message = typeof payload.message === 'string' ? payload.message.trim() : '';
  if (!message || message.length > 500) {
    return { ok: false, message: 'Notification message must be 1 to 500 characters.' };
  }
  const level = payload.level === 'warning' ? 'warning' : 'info';
  return { ok: true, message, level };
}
