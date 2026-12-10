import fs from 'node:fs';
import pg from 'pg';
import { getDatabase } from '@netlify/database';
import { config } from './env.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../utils/appError.js';

const { Pool } = pg;

export function buildSslOptions(dbConfig) {
  if (!dbConfig || dbConfig.sslMode === 'disable') {
    return false;
  }

  const ssl = {
    rejectUnauthorized: Boolean(dbConfig.sslRejectUnauthorized),
  };

  if (dbConfig.sslCaPath) {
    ssl.ca = fs.readFileSync(dbConfig.sslCaPath, 'utf8');
  }

  return ssl;
}

export function buildPoolOptions(dbConfig) {
  const base = {
    max: dbConfig.poolMax,
    idleTimeoutMillis: dbConfig.idleTimeoutMillis,
    connectionTimeoutMillis: dbConfig.connectionTimeoutMillis,
    ssl: buildSslOptions(dbConfig),
  };

  if (dbConfig.databaseUrl) {
    return {
      ...base,
      connectionString: dbConfig.databaseUrl,
    };
  }

  return {
    ...base,
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
    password: dbConfig.password,
  };
}

let activePool = null;

export function getPool(dbConfig = config.db) {
  if (!dbConfig.isConfigured) {
    return null;
  }

  if (!activePool) {
    // Netlify Database: let @netlify/database pick the driver and TLS settings
    activePool =
      dbConfig.source === 'netlify' ? getDatabase().pool : new Pool(buildPoolOptions(dbConfig));
    activePool.on('error', (err) => {
      logger.error('Unexpected PostgreSQL pool error', {
        code: err.code || 'PG_POOL_ERROR',
        message: err.message,
      });
    });
  }

  return activePool;
}

export async function query(text, params = [], dbConfig = config.db) {
  const pool = getPool(dbConfig);
  if (!pool) {
    throw new AppError('Database is not configured', {
      statusCode: 503,
      code: 'DATABASE_NOT_CONFIGURED',
    });
  }
  return pool.query(text, params);
}

export async function withTransaction(fn, dbConfig = config.db) {
  const pool = getPool(dbConfig);
  if (!pool) {
    throw new AppError('Database is not configured', {
      statusCode: 503,
      code: 'DATABASE_NOT_CONFIGURED',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (activePool) {
    const poolToClose = activePool;
    activePool = null;
    await poolToClose.end();
  }
}
