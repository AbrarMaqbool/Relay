import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { config } from '../../server/src/config/env.js';
import { closePool, query } from '../../server/src/config/database.js';
import { createApp } from '../../server/src/app.js';

const hasLiveDb = Boolean(config.db.isConfigured);
const liveTest = hasLiveDb ? test : test.skip;

liveTest(
  'Live Supabase PostgreSQL health and schema verification',
  async () => {
    const healthRes = await query('SELECT 1 AS ok');
    assert.equal(healthRes.rows[0].ok, 1);

    const { rows } = await query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_name IN (
           'sessions', 'participants', 'polls', 'poll_options',
           'poll_responses', 'qa_questions', 'qa_votes'
         )`,
    );
    assert.equal(rows.length, 7);

    const app = createApp();
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();

    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health/db`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.database.connected, true);
    } finally {
      await new Promise((resolve) => server.close(resolve));
      await closePool();
    }
  },
);
