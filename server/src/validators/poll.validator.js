import { AppError } from '../utils/appError.js';
import { isValidUuid } from '../utils/crypto.js';

function validationError(message, fields) {
  return new AppError(message, {
    statusCode: 400,
    code: 'VALIDATION_ERROR',
    details: { fields },
  });
}

function validateOptionsArray(options) {
  if (!Array.isArray(options) || options.length < 2 || options.length > 6) {
    return { error: 'Polls must have between 2 and 6 answer options.' };
  }
  const cleaned = [];
  for (let i = 0; i < options.length; i += 1) {
    const raw = typeof options[i] === 'string' ? options[i] : options[i]?.optionText ?? options[i]?.text;
    if (typeof raw !== 'string' || raw.trim().length < 1 || raw.trim().length > 300) {
      return { error: `Option ${String.fromCharCode(65 + i)} must be 1 to 300 characters.` };
    }
    cleaned.push(raw.trim());
  }
  return { options: cleaned };
}

export function validateCreatePollPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be a JSON object', { body: 'Expected JSON object' });
  }

  const fields = {};

  if (typeof body.questionText !== 'string' || body.questionText.trim().length < 3 || body.questionText.trim().length > 500) {
    fields.questionText = 'Question text must be between 3 and 500 characters.';
  }

  const optCheck = validateOptionsArray(body.options);
  if (optCheck.error) {
    fields.options = optCheck.error;
  }

  const correctAnswerEnabled = body.correctAnswerEnabled ?? false;
  if (typeof correctAnswerEnabled !== 'boolean') {
    fields.correctAnswerEnabled = 'correctAnswerEnabled must be a boolean.';
  }

  let correctOptionIndex = null;
  if (correctAnswerEnabled && !optCheck.error) {
    if (
      !Number.isInteger(body.correctOptionIndex) ||
      body.correctOptionIndex < 0 ||
      body.correctOptionIndex >= optCheck.options.length
    ) {
      fields.correctOptionIndex = 'Select a valid correct answer option.';
    } else {
      correctOptionIndex = body.correctOptionIndex;
    }
  }

  let responseTimerSeconds = null;
  if (body.responseTimerSeconds !== undefined && body.responseTimerSeconds !== null) {
    if (
      !Number.isInteger(body.responseTimerSeconds) ||
      body.responseTimerSeconds < 0 ||
      body.responseTimerSeconds > 3600
    ) {
      fields.responseTimerSeconds = 'Response timer must be between 0 and 3600 seconds.';
    } else if (body.responseTimerSeconds > 0) {
      responseTimerSeconds = body.responseTimerSeconds;
    }
  }

  const anonymousResponses = body.anonymousResponses ?? true;
  if (typeof anonymousResponses !== 'boolean') {
    fields.anonymousResponses = 'anonymousResponses must be a boolean.';
  }

  if (Object.keys(fields).length > 0) {
    throw validationError('Invalid Poll configuration', fields);
  }

  return {
    questionText: body.questionText.trim(),
    options: optCheck.options,
    correctAnswerEnabled,
    correctOptionIndex,
    responseTimerSeconds,
    anonymousResponses,
  };
}

export function validateUpdatePollPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('Request body must be a JSON object', { body: 'Expected JSON object' });
  }

  const fields = {};
  const updates = {};

  if (body.questionText !== undefined) {
    if (typeof body.questionText !== 'string' || body.questionText.trim().length < 3 || body.questionText.trim().length > 500) {
      fields.questionText = 'Question text must be between 3 and 500 characters.';
    } else {
      updates.questionText = body.questionText.trim();
    }
  }

  if (body.options !== undefined) {
    const optCheck = validateOptionsArray(body.options);
    if (optCheck.error) {
      fields.options = optCheck.error;
    } else {
      updates.options = optCheck.options;
    }
  }

  if (body.correctAnswerEnabled !== undefined) {
    if (typeof body.correctAnswerEnabled !== 'boolean') {
      fields.correctAnswerEnabled = 'correctAnswerEnabled must be a boolean.';
    } else {
      updates.correctAnswerEnabled = body.correctAnswerEnabled;
    }
  }

  if (body.correctOptionIndex !== undefined && body.correctOptionIndex !== null) {
    if (!Number.isInteger(body.correctOptionIndex) || body.correctOptionIndex < 0) {
      fields.correctOptionIndex = 'correctOptionIndex must be a non-negative integer.';
    } else {
      updates.correctOptionIndex = body.correctOptionIndex;
    }
  }

  if (body.responseTimerSeconds !== undefined) {
    if (
      body.responseTimerSeconds !== null &&
      (!Number.isInteger(body.responseTimerSeconds) ||
        body.responseTimerSeconds < 0 ||
        body.responseTimerSeconds > 3600)
    ) {
      fields.responseTimerSeconds = 'Response timer must be between 0 and 3600 seconds.';
    } else {
      updates.responseTimerSeconds = body.responseTimerSeconds && body.responseTimerSeconds > 0
        ? body.responseTimerSeconds
        : null;
    }
  }

  if (body.anonymousResponses !== undefined) {
    if (typeof body.anonymousResponses !== 'boolean') {
      fields.anonymousResponses = 'anonymousResponses must be a boolean.';
    } else {
      updates.anonymousResponses = body.anonymousResponses;
    }
  }

  if (Object.keys(fields).length > 0) {
    throw validationError('Invalid Poll update', fields);
  }

  if (Object.keys(updates).length === 0) {
    throw validationError('No valid Poll fields provided for update', { body: 'Empty update' });
  }

  return updates;
}

export function validateSubmitResponsePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, message: 'Response payload must be an object.' };
  }
  if (!isValidUuid(payload.pollId)) {
    return { ok: false, message: 'Valid pollId (UUID) is required.' };
  }
  if (!isValidUuid(payload.optionId)) {
    return { ok: false, message: 'Valid optionId (UUID) is required.' };
  }
  return { ok: true, pollId: payload.pollId, optionId: payload.optionId };
}
