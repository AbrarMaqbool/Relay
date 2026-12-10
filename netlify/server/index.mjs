// Netlify Server entry: runs the existing Relay Express + WebSocket server.
// The http.Server is exported without calling listen(); Netlify sends requests
// (including WebSocket upgrades on /ws) to it. Static pages in client/ are
// served by Netlify's CDN, so this server only receives /api/* and /ws traffic.
import { onShutdown } from '@netlify/server';
import { closePool } from '../../server/src/config/database.js';
import { createRelayServer } from '../../server/src/relayServer.js';
import { logger } from '../../server/src/utils/logger.js';

const { server, wsServer, pollService } = createRelayServer();

onShutdown(async ({ drained }) => {
  pollService.shutdownTimers();
  try {
    // 1012 = "service restart": clients reconnect to another instance right away
    await wsServer.shutdown({ code: 1012, reason: 'Server restarting' });
  } catch (err) {
    logger.error('Error while closing WebSocket server', { message: err.message });
  }
  await drained;
  await closePool();
});

export default server;
