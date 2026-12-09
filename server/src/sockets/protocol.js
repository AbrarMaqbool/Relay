/**
 * Centralized WebSocket protocol constants, limits, and envelope builders.
 */

export const WS_PATH = '/ws';
export const MAX_MESSAGE_BYTES = 16 * 1024; // 16 KB
export const AUTH_TIMEOUT_MS = 10_000;
export const HEARTBEAT_INTERVAL_MS = 30_000;
export const RATE_LIMIT_WINDOW_MS = 10_000;
export const RATE_LIMIT_MAX_MESSAGES = 30;

export const WS_EVENTS = Object.freeze({
  // Connection & Session Sync
  JOIN_SESSION: 'JOIN_SESSION',
  JOIN_SUCCESS: 'JOIN_SUCCESS',
  SESSION_STATE: 'SESSION_STATE',
  SESSION_NOTIFICATION: 'SESSION_NOTIFICATION',
  SESSION_ENDED: 'SESSION_ENDED',
  HOST_STATUS_UPDATED: 'HOST_STATUS_UPDATED',

  // Presence
  PARTICIPANT_JOINED: 'PARTICIPANT_JOINED',
  PARTICIPANT_RECONNECTED: 'PARTICIPANT_RECONNECTED',
  PARTICIPANT_DISCONNECTED: 'PARTICIPANT_DISCONNECTED',
  PARTICIPANT_COUNT_UPDATED: 'PARTICIPANT_COUNT_UPDATED',

  // Polls (Module 6)
  POLL_PUBLISHED: 'POLL_PUBLISHED',
  POLL_SUBMIT_RESPONSE: 'POLL_SUBMIT_RESPONSE',
  POLL_RESPONSE_RECORDED: 'POLL_RESPONSE_RECORDED',
  POLL_RESULTS_UPDATED: 'POLL_RESULTS_UPDATED',
  POLL_CLOSED: 'POLL_CLOSED',
  POLL_CORRECT_ANSWER_REVEALED: 'POLL_CORRECT_ANSWER_REVEALED',

  // Q&A (Module 7)
  QA_SUBMIT_QUESTION: 'QA_SUBMIT_QUESTION',
  QA_QUESTION_PENDING: 'QA_QUESTION_PENDING',
  QA_QUESTION_PUBLISHED: 'QA_QUESTION_PUBLISHED',
  QA_VOTE: 'QA_VOTE',
  QA_VOTE_UPDATED: 'QA_VOTE_UPDATED',
  QA_QUESTION_UPDATED: 'QA_QUESTION_UPDATED',
  QA_QUESTION_DELETED: 'QA_QUESTION_DELETED',

  // System
  PING: 'PING',
  PONG: 'PONG',
  ACK: 'ACK',
  ERROR: 'ERROR',
});

export const WS_ERROR_CODES = Object.freeze({
  INVALID_JSON: 'INVALID_JSON',
  MESSAGE_TOO_LARGE: 'MESSAGE_TOO_LARGE',
  INVALID_ENVELOPE: 'INVALID_ENVELOPE',
  UNKNOWN_EVENT: 'UNKNOWN_EVENT',
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  AUTH_TIMEOUT: 'AUTH_TIMEOUT',
  AUTH_FAILED: 'AUTH_FAILED',
  SESSION_NOT_FOUND: 'SESSION_NOT_FOUND',
  SESSION_NOT_ACTIVE: 'SESSION_NOT_ACTIVE',
  FORBIDDEN: 'FORBIDDEN',
  RATE_LIMITED: 'RATE_LIMITED',
  POLL_NOT_FOUND: 'POLL_NOT_FOUND',
  POLL_CLOSED: 'POLL_CLOSED',
  INVALID_OPTION: 'INVALID_OPTION',
  ALREADY_SUBMITTED: 'ALREADY_SUBMITTED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});

let eventCounter = 0;

export function createServerEvent(type, sessionId, payload = {}) {
  eventCounter += 1;
  return {
    type,
    eventId: `evt-${Date.now()}-${eventCounter}`,
    sessionId: sessionId || null,
    payload,
    timestamp: new Date().toISOString(),
  };
}

export function createAckEvent(requestId, sessionId, payload = {}) {
  return {
    type: WS_EVENTS.ACK,
    requestId: requestId || null,
    sessionId: sessionId || null,
    success: true,
    payload,
    timestamp: new Date().toISOString(),
  };
}

export function createErrorEvent({ requestId = null, sessionId = null, code, message }) {
  return {
    type: WS_EVENTS.ERROR,
    requestId,
    sessionId,
    code,
    message,
    timestamp: new Date().toISOString(),
  };
}
