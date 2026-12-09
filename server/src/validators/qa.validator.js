import { AppError } from '../utils/appError.js';
import { isValidUuid } from '../utils/crypto.js';

function validationError(message, fields) {
  return new AppError(message, {
    statusCode: 400,
    code: 'VALIDATION_ERROR',
    details: { fields },
  });
}

export function validateSubmitQuestionPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, message: 'Question payload must be a JSON object.' };
  }
  const text = typeof payload.questionText === 'string' ? payload.questionText.trim() : '';
  if (text.length < 3 || text.length > 280) {
    return { ok: false, message: 'Question must be between 3 and 280 characters.' };
  }
  const isAnonymous = payload.isAnonymous === undefined ? true : Boolean(payload.isAnonymous);
  return { ok: true, questionText: text, isAnonymous };
}

export function validateQaVotePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, message: 'Vote payload must be a JSON object.' };
  }
  if (!isValidUuid(payload.questionId)) {
    return { ok: false, message: 'Valid questionId (UUID) is required.' };
  }
  return { ok: true, questionId: payload.questionId };
}

const ALLOWED_MODERATION_STATUSES = new Set(['published', 'answered', 'deleted']);

export function validateModerateQuestionPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be a JSON object', { body: 'Expected JSON object' });
  }

  const fields = {};
  const updates = {};

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !ALLOWED_MODERATION_STATUSES.has(body.status)) {
      fields.status = 'status must be published, answered, or deleted.';
    } else {
      updates.status = body.status;
    }
  }

  if (body.isPinned !== undefined) {
    if (typeof body.isPinned !== 'boolean') {
      fields.isPinned = 'isPinned must be a boolean.';
    } else {
      updates.isPinned = body.isPinned;
    }
  }

  if (body.answerText !== undefined) {
    if (body.answerText !== null && (typeof body.answerText !== 'string' || body.answerText.trim().length > 1000)) {
      fields.answerText = 'answerText must be null or up to 1000 characters.';
    } else {
      updates.answerText = body.answerText ? body.answerText.trim() || null : null;
    }
  }

  if (Object.keys(fields).length > 0) {
    throw validationError('Invalid Q&A moderation payload', fields);
  }
  if (Object.keys(updates).length === 0) {
    throw validationError('At least one moderation field is required', { body: 'Empty update' });
  }

  return updates;
}
