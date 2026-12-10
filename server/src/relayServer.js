import http from 'node:http';
import { config } from './config/env.js';
import { createApp } from './app.js';
import { createPollService } from './services/poll.service.js';
import { createQaService } from './services/qa.service.js';
import { createSessionService } from './services/session.service.js';
import * as qaRepository from './repositories/qa.repository.js';
import * as sessionRepository from './repositories/session.repository.js';
import * as participantRepository from './repositories/participant.repository.js';
import { createRelayWsServer } from './sockets/wsServer.js';

/**
 * Builds the Relay HTTP server (Express REST API + ws WebSocket server on /ws)
 * without starting to listen, so it can be started locally (server.js) or
 * handed to Netlify Server (netlify/server/index.mjs).
 */
export function createRelayServer({ appConfig = config } = {}) {
  const pollService = createPollService();
  const sessionService = createSessionService();
  const qaService = createQaService({
    qaRepository,
    sessionRepository,
    participantRepository,
  });
  const app = createApp({ appConfig, sessionService, pollService, qaService });

  // Single HTTP server hosting both Express REST APIs and the ws WebSocket server
  const server = http.createServer(app);
  const wsServer = createRelayWsServer({
    httpServer: server,
    appConfig,
    sessionService,
    pollService,
    qaService,
  });

  return { server, wsServer, pollService };
}
