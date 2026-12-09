import { query } from '../config/database.js';
import { config } from '../config/env.js';

export async function pingDatabase(dbConfig = config.db) {
  const startedAt = Date.now();
  const result = await query(
    'SELECT NOW() AS server_time, current_database() AS database_name',
    [],
    dbConfig
  );
  const latencyMs = Date.now() - startedAt;

  return {
    connected: true,
    latencyMs,
    serverTime: result.rows[0]?.server_time ?? null,
    databaseName: result.rows[0]?.database_name ?? null,
  };
}
