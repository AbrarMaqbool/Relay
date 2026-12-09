import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../server/src/config/env.js';
import { closePool, getPool } from '../server/src/config/database.js';
import { logger } from '../server/src/utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export function listMigrationFiles(dir = MIGRATIONS_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));
}

async function runMigrations() {
  if (!config.db.isConfigured) {
    logger.error('Cannot run migrations: database environment variables are not configured.');
    process.exitCode = 1;
    return;
  }

  const pool = getPool();
  const files = listMigrationFiles();

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await pool.query('SELECT filename FROM schema_migrations');
    const appliedSet = new Set(appliedRes.rows.map((r) => r.filename));

    let appliedCount = 0;
    for (const file of files) {
      if (appliedSet.has(file)) {
        logger.info('Skipping already applied migration', { file });
        continue;
      }

      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        appliedCount += 1;
        logger.info('Applied migration successfully', { file });
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }

    logger.info('Migration run completed', { totalFiles: files.length, newlyApplied: appliedCount });
  } catch (err) {
    logger.error('Migration failed', { code: err.code || 'MIGRATION_ERROR', message: err.message });
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runMigrations();
}
