import { config } from '../server/src/config/env.js';
import { closePool, getPool } from '../server/src/config/database.js';
import { logger } from '../server/src/utils/logger.js';

async function testConnection() {
  if (!config.db.isConfigured) {
    logger.error('Database connection test skipped: DATABASE_URL or PGHOST/PGUSER/PGDATABASE not set.');
    process.exitCode = 1;
    return;
  }

  const pool = getPool();
  const startedAt = Date.now();
  try {
    const res = await pool.query('SELECT NOW() AS server_time, current_database() AS database_name');
    const latencyMs = Date.now() - startedAt;
    logger.info('PostgreSQL connection test succeeded', {
      latencyMs,
      databaseName: res.rows[0]?.database_name,
      serverTime: res.rows[0]?.server_time,
      sslMode: config.db.sslMode,
    });
  } catch (err) {
    logger.error('PostgreSQL connection test failed', {
      code: err.code || 'PG_CONN_ERROR',
      message: err.message,
    });
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

testConnection();
