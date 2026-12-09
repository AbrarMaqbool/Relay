/**
 * Reusable Vanilla JS WebSocket Client for Relay (Module 5).
 * Uses the browser's native WebSocket API with requestId correlation,
 * heartbeat RTT measurement, and bounded exponential backoff reconnection.
 */

export const WS_EVENTS = Object.freeze({
  JOIN_SESSION: 'JOIN_SESSION',
  JOIN_SUCCESS: 'JOIN_SUCCESS',
  SESSION_STATE: 'SESSION_STATE',
  SESSION_NOTIFICATION: 'SESSION_NOTIFICATION',
  SESSION_ENDED: 'SESSION_ENDED',
  HOST_STATUS_UPDATED: 'HOST_STATUS_UPDATED',
  PARTICIPANT_JOINED: 'PARTICIPANT_JOINED',
  PARTICIPANT_RECONNECTED: 'PARTICIPANT_RECONNECTED',
  PARTICIPANT_DISCONNECTED: 'PARTICIPANT_DISCONNECTED',
  PARTICIPANT_COUNT_UPDATED: 'PARTICIPANT_COUNT_UPDATED',
  POLL_PUBLISHED: 'POLL_PUBLISHED',
  POLL_SUBMIT_RESPONSE: 'POLL_SUBMIT_RESPONSE',
  POLL_RESPONSE_RECORDED: 'POLL_RESPONSE_RECORDED',
  POLL_RESULTS_UPDATED: 'POLL_RESULTS_UPDATED',
  POLL_CLOSED: 'POLL_CLOSED',
  POLL_CORRECT_ANSWER_REVEALED: 'POLL_CORRECT_ANSWER_REVEALED',
  QA_SUBMIT_QUESTION: 'QA_SUBMIT_QUESTION',
  QA_QUESTION_PENDING: 'QA_QUESTION_PENDING',
  QA_QUESTION_PUBLISHED: 'QA_QUESTION_PUBLISHED',
  QA_VOTE: 'QA_VOTE',
  QA_VOTE_UPDATED: 'QA_VOTE_UPDATED',
  QA_QUESTION_UPDATED: 'QA_QUESTION_UPDATED',
  QA_QUESTION_DELETED: 'QA_QUESTION_DELETED',
  PING: 'PING',
  PONG: 'PONG',
  ACK: 'ACK',
  ERROR: 'ERROR',
});

const PERMANENT_CLOSE_CODES = new Set([1000, 4001, 4003]);

function makeRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export class RelaySocketClient {
  constructor({
    sessionId = '',
    sessionCode = '',
    token = '',
    onStatusChange = null,
    heartbeatMs = 25000,
    maxReconnectDelayMs = 30000,
  } = {}) {
    this.sessionId = sessionId;
    this.sessionCode = sessionCode;
    this.token = token;
    this.onStatusChange = onStatusChange;
    this.heartbeatMs = heartbeatMs;
    this.maxReconnectDelayMs = maxReconnectDelayMs;

    this.ws = null;
    this.status = 'disconnected';
    this.reconnectAttempt = 0;
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.manualClose = false;
    this.lastRttMs = null;

    this.listeners = new Map();
    this.pendingRequests = new Map();
  }

  getUrl() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  setStatus(nextStatus, detail = '') {
    this.status = nextStatus;
    if (typeof this.onStatusChange === 'function') {
      this.onStatusChange(nextStatus, { detail, rttMs: this.lastRttMs });
    }
  }

  on(eventType, handler) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType).add(handler);
    return () => this.off(eventType, handler);
  }

  off(eventType, handler) {
    this.listeners.get(eventType)?.delete(handler);
  }

  emit(eventType, message) {
    const set = this.listeners.get(eventType);
    if (!set) return;
    for (const handler of set) {
      try {
        handler(message);
      } catch (err) {
        console.error('WebSocket listener error:', err);
      }
    }
  }

  connect() {
    if (!this.token || (!this.sessionId && !this.sessionCode)) {
      this.setStatus('error', 'Missing Session credentials');
      return;
    }

    this.manualClose = false;
    this.clearTimers();
    this.setStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    const socket = new WebSocket(this.getUrl());
    this.ws = socket;

    socket.addEventListener('open', () => {
      // Authenticate immediately upon TCP/WS upgrade
      this.sendRaw({
        type: WS_EVENTS.JOIN_SESSION,
        requestId: makeRequestId(),
        payload: {
          ...(this.sessionId ? { sessionId: this.sessionId } : {}),
          ...(this.sessionCode ? { sessionCode: this.sessionCode } : {}),
          token: this.token,
        },
      });
    });

    socket.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === WS_EVENTS.JOIN_SUCCESS) {
        this.reconnectAttempt = 0;
        this.setStatus('connected');
        this.startHeartbeat();
      }

      if (msg.type === WS_EVENTS.PONG && msg.payload?.clientTime) {
        this.lastRttMs = Math.max(0, Date.now() - Number(msg.payload.clientTime));
      }

      if (msg.requestId && this.pendingRequests.has(msg.requestId)) {
        const { resolve, reject, timer } = this.pendingRequests.get(msg.requestId);
        if (msg.type === WS_EVENTS.ACK) {
          clearTimeout(timer);
          this.pendingRequests.delete(msg.requestId);
          resolve(msg);
        } else if (msg.type === WS_EVENTS.ERROR) {
          clearTimeout(timer);
          this.pendingRequests.delete(msg.requestId);
          const err = new Error(msg.message || 'WebSocket command failed');
          err.code = msg.code || 'WS_ERROR';
          reject(err);
        }
      }

      this.emit(msg.type, msg);
    });

    socket.addEventListener('close', (event) => {
      this.clearHeartbeat();
      this.rejectAllPending('WebSocket connection closed');

      if (this.manualClose || PERMANENT_CLOSE_CODES.has(event.code)) {
        this.setStatus(event.code === 1000 ? 'disconnected' : 'error', event.reason || '');
        return;
      }

      this.scheduleReconnect();
    });

    socket.addEventListener('error', () => {
      // Close handler manages reconnect
    });
  }

  sendRaw(envelope) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(JSON.stringify(envelope));
    return true;
  }

  sendCommand(type, payload = {}, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        const err = new Error('WebSocket is not connected');
        err.code = 'WS_NOT_CONNECTED';
        reject(err);
        return;
      }

      const requestId = makeRequestId();
      const timer = window.setTimeout(() => {
        this.pendingRequests.delete(requestId);
        const err = new Error(`Command ${type} timed out`);
        err.code = 'WS_TIMEOUT';
        reject(err);
      }, timeoutMs);

      this.pendingRequests.set(requestId, { resolve, reject, timer });

      this.sendRaw({
        type,
        requestId,
        ...(this.sessionId ? { sessionId: this.sessionId } : {}),
        payload,
      });
    });
  }

  startHeartbeat() {
    this.clearHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendRaw({
          type: WS_EVENTS.PING,
          requestId: makeRequestId(),
          payload: { clientTime: Date.now() },
        });
      }
    }, this.heartbeatMs);
  }

  clearHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  clearTimers() {
    this.clearHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  rejectAllPending(reason) {
    for (const [id, entry] of this.pendingRequests.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
      this.pendingRequests.delete(id);
    }
  }

  scheduleReconnect() {
    const baseDelay = Math.min(this.maxReconnectDelayMs, 1000 * 2 ** this.reconnectAttempt);
    const jitter = Math.floor(Math.random() * 400);
    const delay = baseDelay + jitter;
    this.reconnectAttempt += 1;
    this.setStatus('reconnecting', `Retrying in ${Math.round(delay / 1000)}s`);

    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  disconnect() {
    this.manualClose = true;
    this.clearTimers();
    this.rejectAllPending('Disconnected');
    if (this.ws) {
      this.ws.close(1000, 'Client disconnected');
      this.ws = null;
    }
    this.setStatus('disconnected');
  }
}
