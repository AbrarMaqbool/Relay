import { AppError } from '../utils/appError.js';

function validationError(message, fields) {
  return new AppError(message, {
    statusCode: 400,
    code: 'VALIDATION_ERROR',
    details: { fields },
  });
}

export function validateSessionCodeParam(rawCode) {
  if (typeof rawCode !== 'string') {
    throw validationError('Session code is required', { code: 'Invalid session code' });
  }
  const normalized = rawCode.trim().toUpperCase();
  if (normalized.length < 3 || normalized.length > 16 || !/^[A-Z0-9-]+$/.test(normalized)) {
    throw validationError('Session code format is invalid', {
      code: 'Use 3 to 16 alphanumeric characters or hyphens.',
    });
  }
  return normalized;
}

export function validateJoinSessionPayload(body) {
  if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
    throw validationError('Request body must be a JSON object', { body: 'Expected JSON object' });
  }

  const payload = body || {};
  const fields = {};

  let displayName = null;
  if (payload.displayName !== undefined && payload.displayName !== null) {
    if (typeof payload.displayName !== 'string') {
      fields.displayName = 'Display name must be a string.';
    } else {
      const trimmed = payload.displayName.trim();
      if (trimmed.length > 80) {
        fields.displayName = 'Display name must be 80 characters or fewer.';
      } else if (trimmed.length > 0) {
        displayName = trimmed;
      }
    }
  }

  let reconnectToken = '';
  if (payload.reconnectToken !== undefined && payload.reconnectToken !== null && payload.reconnectToken !== '') {
    if (typeof payload.reconnectToken !== 'string' || payload.reconnectToken.trim().length < 10 || payload.reconnectToken.trim().length > 256) {
      fields.reconnectToken = 'Invalid reconnect token format.';
    } else {
      reconnectToken = payload.reconnectToken.trim();
    }
  }

  if (Object.keys(fields).length > 0) {
    throw validationError('Invalid participant join payload', fields);
  }

  return { displayName, reconnectToken };
}
