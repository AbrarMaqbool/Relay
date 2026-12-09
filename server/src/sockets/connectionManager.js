import { WebSocket } from 'ws';

/**
 * In-memory WebSocket ConnectionManager.
 * Tracks authenticated sockets by Session without storing socket state in PostgreSQL.
 */
export class ConnectionManager {
  constructor() {
    /** @type {Map<string, Set<object>>} */
    this.sessions = new Map();
    /** @type {Map<WebSocket, object>} */
    this.sockets = new Map();
    this.metrics = {
      messagesReceived: 0,
      messagesSent: 0,
      errorsSent: 0,
    };
  }

  registerSocket(ws, context) {
    // Supersede duplicate socket for the same participantId in the same session
    let replacedExisting = false;
    if (context.role === 'participant' && context.participantId) {
      const existingSet = this.sessions.get(context.sessionId);
      if (existingSet) {
        for (const ctx of existingSet) {
          if (ctx.role === 'participant' && ctx.participantId === context.participantId && ctx.ws !== ws) {
            replacedExisting = true;
            this.unregisterSocket(ctx.ws);
            if (ctx.ws.readyState === WebSocket.OPEN || ctx.ws.readyState === WebSocket.CONNECTING) {
              ctx.ws.close(4001, 'Superseded by new connection');
            }
          }
        }
      }
    }

    this.sockets.set(ws, context);
    let set = this.sessions.get(context.sessionId);
    if (!set) {
      set = new Set();
      this.sessions.set(context.sessionId, set);
    }
    set.add(context);

    return { replacedExisting };
  }

  unregisterSocket(ws) {
    const context = this.sockets.get(ws);
    if (!context) return null;

    this.sockets.delete(ws);
    const set = this.sessions.get(context.sessionId);
    if (set) {
      set.delete(context);
      if (set.size === 0) {
        this.sessions.delete(context.sessionId);
      }
    }

    return context;
  }

  getContext(ws) {
    return this.sockets.get(ws) || null;
  }

  getOnlineParticipantCount(sessionId) {
    const set = this.sessions.get(sessionId);
    if (!set) return 0;
    const uniqueParticipants = new Set();
    for (const ctx of set) {
      if (ctx.role === 'participant' && ctx.participantId) {
        uniqueParticipants.add(ctx.participantId);
      }
    }
    return uniqueParticipants.size;
  }

  isHostOnline(sessionId) {
    const set = this.sessions.get(sessionId);
    if (!set) return false;
    for (const ctx of set) {
      if (ctx.role === 'host' && ctx.ws.readyState === WebSocket.OPEN) {
        return true;
      }
    }
    return false;
  }

  sendJson(ws, messageObj) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(messageObj));
    this.metrics.messagesSent += 1;
    if (messageObj?.type === 'ERROR') {
      this.metrics.errorsSent += 1;
    }
    return true;
  }

  broadcastToSession(sessionId, messageObj, { excludeSocket = null, roles = null } = {}) {
    const set = this.sessions.get(sessionId);
    if (!set) return 0;
    let delivered = 0;
    for (const ctx of set) {
      if (excludeSocket && ctx.ws === excludeSocket) continue;
      if (roles && !roles.includes(ctx.role)) continue;
      if (this.sendJson(ctx.ws, messageObj)) {
        delivered += 1;
      }
    }
    return delivered;
  }

  getMetrics() {
    return {
      activeSockets: this.sockets.size,
      activeSessions: this.sessions.size,
      ...this.metrics,
    };
  }
}
