import http from 'node:http';
import { config } from './config/env.js';
import { closePool } from './config/database.js';
import { createApp } from './app.js';
import { createPollService } from './services/poll.service.js';
import { createQaService } from './services/qa.service.js';
import { createSessionService } from './services/session.service.js';
import * as qaRepository from './repositories/qa.repository.js';
import * as sessionRepository from './repositories/session.repository.js';
import * as participantRepository from './repositories/participant.repository.js';
import { createRelayWsServer } from './sockets/wsServer.js';
import { logger } from './utils/logger.js';

const pollService = createPollService();
const sessionService = createSessionService();
const qaService = createQaService({
  qaRepository,
  sessionRepository,
  participantRepository,
});
const app = createApp({ appConfig: config, sessionService, pollService, qaService });

// Single HTTP server hosting both Express REST APIs and the ws WebSocket server
const server = http.createServer(app);
const wsServer = createRelayWsServer({
  httpServer: server,
  appConfig: config,
  sessionService,
  pollService,
  qaService,
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info('Shutdown signal received; closing WebSocket server, HTTP server, and DB pool', {
    signal,
  });

  pollService.shutdownTimers();
  try {
    await wsServer.shutdown();
  } catch (wsErr) {
    logger.error('Error while closing WebSocket server', { message: wsErr.message });
  }

  server.close(async (serverErr) => {
    if (serverErr) {
      logger.error('Error while closing HTTP server', { message: serverErr.message });
    }
    try {
      await closePool();
      logger.info('Database pool closed cleanly');
      process.exit(serverErr ? 1 : 0);
    } catch (dbErr) {
      logger.error('Error while closing database pool', { message: dbErr.message });
      process.exit(1);
    }
  });

  setTimeout(() => {
    logger.warn('Forcing shutdown after timeout');
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

server.listen(config.port, config.host, () => {
  logger.info('Relay server listening', {
    host: config.host,
    port: config.port,
    environment: config.nodeEnv,
    databaseConfigured: config.db.isConfigured,
    wsPath: '/ws',
  });
});
