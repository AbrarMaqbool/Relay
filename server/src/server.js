import { config } from './config/env.js';
import { closePool } from './config/database.js';
import { createRelayServer } from './relayServer.js';
import { logger } from './utils/logger.js';

const { server, wsServer, pollService } = createRelayServer();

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
