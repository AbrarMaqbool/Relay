import { config } from '../config/env.js';
import { pingDatabase } from '../repositories/health.repository.js';
import { logger } from '../utils/logger.js';

export function createHealthService({
  appConfig = config,
  pingDb = () => pingDatabase(appConfig.db),
} = {}) {
  return {
    getApplicationHealth({ verbose = false } = {}) {
      const payload = {
        status: 'ok',
        service: 'relay-api',
        environment: appConfig.nodeEnv,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      };

      if (verbose) {
        payload.details = {
          nodeVersion: process.version,
          databaseConfigured: appConfig.db.isConfigured,
          sslMode: appConfig.db.sslMode,
        };
      }

      return payload;
    },

    async getDatabaseHealth() {
      if (!appConfig.db.isConfigured) {
        return {
          statusCode: 503,
          body: {
            status: 'degraded',
            timestamp: new Date().toISOString(),
            database: {
              configured: false,
              connected: false,
            },
            error: {
              code: 'DATABASE_NOT_CONFIGURED',
              message: 'PostgreSQL connection variables are not configured on the server.',
            },
          },
        };
      }

      try {
        const dbStatus = await pingDb();
        return {
          statusCode: 200,
          body: {
            status: 'ok',
            timestamp: new Date().toISOString(),
            database: {
              configured: true,
              connected: dbStatus.connected,
              latencyMs: dbStatus.latencyMs,
              serverTime: dbStatus.serverTime,
            },
          },
        };
      } catch (err) {
        logger.error('Database health check failed', {
          code: err.code || 'PG_HEALTH_ERROR',
          message: err.message,
        });
        return {
          statusCode: 503,
          body: {
            status: 'degraded',
            timestamp: new Date().toISOString(),
            database: {
              configured: true,
              connected: false,
            },
            error: {
              code: 'DATABASE_UNAVAILABLE',
              message: 'Unable to reach PostgreSQL database.',
            },
          },
        };
      }
    },
  };
}
