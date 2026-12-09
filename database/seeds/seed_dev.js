import crypto from 'node:crypto';
import { config } from '../../server/src/config/env.js';
import { closePool, withTransaction } from '../../server/src/config/database.js';
import { logger } from '../../server/src/utils/logger.js';

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

async function seedDevelopmentData() {
  if (!config.db.isConfigured) {
    logger.error('Cannot seed database: database environment variables are not configured.');
    process.exitCode = 1;
    return;
  }

  try {
    await withTransaction(async (client) => {
      const existing = await client.query('SELECT id FROM sessions WHERE code = $1', ['CS-4029']);
      if (existing.rows.length > 0) {
        logger.info('Development seed already present; skipping insert', { code: 'CS-4029' });
        return;
      }

      const sessionRes = await client.query(
        `INSERT INTO sessions (
          code, title, description, host_token_hash, session_mode,
          allow_anonymous_joining, show_results_automatically, status, started_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        RETURNING id`,
        [
          'CS-4029',
          'CS-301: TCP & Congestion Control',
          'Development seed session for Module 2 verification.',
          sha256('dev-seed-host-token-placeholder'),
          'polls_and_qa',
          true,
          true,
          'active',
        ]
      );
      const sessionId = sessionRes.rows[0].id;

      const participantRes = await client.query(
        `INSERT INTO participants (session_id, display_name, participant_token_hash)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [sessionId, 'Alex Rivera', sha256('dev-seed-participant-token-placeholder')]
      );
      const participantId = participantRes.rows[0].id;

      const pollRes = await client.query(
        `INSERT INTO polls (
          session_id, question_text, status, correct_answer_enabled,
          response_timer_seconds, anonymous_responses, published_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
        RETURNING id`,
        [
          sessionId,
          'Which TCP mechanism halves the congestion window (cwnd) upon a triple duplicate ACK?',
          'published',
          true,
          60,
          true,
        ]
      );
      const pollId = pollRes.rows[0].id;

      const options = [
        'Slow Start',
        'Fast Recovery (TCP Reno)',
        'Additive Increase',
        'Stop-and-Wait ARQ',
      ];
      let correctOptionId = null;
      for (let i = 0; i < options.length; i += 1) {
        const optRes = await client.query(
          `INSERT INTO poll_options (poll_id, option_text, display_order)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [pollId, options[i], i]
        );
        if (i === 1) correctOptionId = optRes.rows[0].id;
      }

      await client.query('UPDATE polls SET correct_option_id = $1 WHERE id = $2', [
        correctOptionId,
        pollId,
      ]);

      await client.query(
        `INSERT INTO qa_questions (session_id, participant_id, question_text, is_anonymous, status, is_pinned)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          sessionId,
          participantId,
          'Why does TCP Tahoe reset cwnd to 1 MSS on a triple duplicate ACK instead of halving it like Reno?',
          true,
          'published',
          true,
        ]
      );

      logger.info('Development seed inserted successfully', { sessionCode: 'CS-4029' });
    });
  } catch (err) {
    logger.error('Development seed failed', { code: err.code || 'SEED_ERROR', message: err.message });
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

seedDevelopmentData();
