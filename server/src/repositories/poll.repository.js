import { query, withTransaction } from '../config/database.js';
import { config } from '../config/env.js';

function computeResults(options, countsMap) {
  let totalResponses = 0;
  for (const opt of options) {
    totalResponses += countsMap.get(opt.id) || 0;
  }

  const results = options.map((opt) => {
    const count = countsMap.get(opt.id) || 0;
    const percentage = totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0;
    return {
      optionId: opt.id,
      letter: String.fromCharCode(65 + opt.displayOrder),
      optionText: opt.optionText,
      count,
      percentage,
    };
  });

  return { totalResponses, results };
}

function mapPollRow(row, options, countsMap) {
  const { totalResponses, results } = computeResults(options, countsMap);
  return {
    id: row.id,
    sessionId: row.session_id,
    questionText: row.question_text,
    status: row.status,
    correctAnswerEnabled: row.correct_answer_enabled,
    correctOptionId: row.correct_option_id,
    responseTimerSeconds: row.response_timer_seconds,
    anonymousResponses: row.anonymous_responses,
    publishedAt: row.published_at,
    closedAt: row.closed_at,
    createdAt: row.created_at,
    options,
    totalResponses,
    results,
  };
}

async function fetchOptionsAndCounts(clientOrQuery, pollIds) {
  if (!pollIds.length) return { optionsByPoll: new Map(), countsByPoll: new Map() };

  const optRes = await clientOrQuery(
    `SELECT id, poll_id, option_text, display_order
     FROM poll_options
     WHERE poll_id = ANY($1::uuid[])
     ORDER BY display_order ASC`,
    [pollIds]
  );

  const countRes = await clientOrQuery(
    `SELECT poll_id, option_id, COUNT(*)::int AS vote_count
     FROM poll_responses
     WHERE poll_id = ANY($1::uuid[])
     GROUP BY poll_id, option_id`,
    [pollIds]
  );

  const optionsByPoll = new Map();
  for (const r of optRes.rows) {
    if (!optionsByPoll.has(r.poll_id)) optionsByPoll.set(r.poll_id, []);
    optionsByPoll.get(r.poll_id).push({
      id: r.id,
      pollId: r.poll_id,
      optionText: r.option_text,
      displayOrder: r.display_order,
      letter: String.fromCharCode(65 + r.display_order),
    });
  }

  const countsByPoll = new Map();
  for (const r of countRes.rows) {
    if (!countsByPoll.has(r.poll_id)) countsByPoll.set(r.poll_id, new Map());
    countsByPoll.get(r.poll_id).set(r.option_id, Number(r.vote_count));
  }

  return { optionsByPoll, countsByPoll };
}

export async function createPollWithOptions(
  {
    sessionId,
    questionText,
    options,
    correctAnswerEnabled,
    correctOptionIndex,
    responseTimerSeconds,
    anonymousResponses,
  },
  dbConfig = config.db
) {
  return withTransaction(async (client) => {
    const pollRes = await client.query(
      `INSERT INTO polls (
         session_id, question_text, status, correct_answer_enabled,
         response_timer_seconds, anonymous_responses
       ) VALUES ($1, $2, 'draft', $3, $4, $5)
       RETURNING *`,
      [sessionId, questionText, correctAnswerEnabled, responseTimerSeconds, anonymousResponses]
    );
    const pollRow = pollRes.rows[0];

    const insertedOptions = [];
    for (let i = 0; i < options.length; i += 1) {
      const optRes = await client.query(
        `INSERT INTO poll_options (poll_id, option_text, display_order)
         VALUES ($1, $2, $3)
         RETURNING id, poll_id, option_text, display_order`,
        [pollRow.id, options[i], i]
      );
      const r = optRes.rows[0];
      insertedOptions.push({
        id: r.id,
        pollId: r.poll_id,
        optionText: r.option_text,
        displayOrder: r.display_order,
        letter: String.fromCharCode(65 + r.display_order),
      });
    }

    let correctOptionId = null;
    if (correctAnswerEnabled && correctOptionIndex !== null && insertedOptions[correctOptionIndex]) {
      correctOptionId = insertedOptions[correctOptionIndex].id;
      await client.query('UPDATE polls SET correct_option_id = $1 WHERE id = $2', [
        correctOptionId,
        pollRow.id,
      ]);
      pollRow.correct_option_id = correctOptionId;
    }

    return mapPollRow(pollRow, insertedOptions, new Map());
  }, dbConfig);
}

export async function listPollsBySession(sessionId, dbConfig = config.db) {
  const pollsRes = await query(
    `SELECT * FROM polls WHERE session_id = $1 ORDER BY created_at ASC`,
    [sessionId],
    dbConfig
  );
  if (pollsRes.rows.length === 0) return [];

  const pollIds = pollsRes.rows.map((r) => r.id);
  const { optionsByPoll, countsByPoll } = await fetchOptionsAndCounts(
    (sql, params) => query(sql, params, dbConfig),
    pollIds
  );

  return pollsRes.rows.map((row) =>
    mapPollRow(row, optionsByPoll.get(row.id) || [], countsByPoll.get(row.id) || new Map())
  );
}

export async function findPollById(pollId, dbConfig = config.db) {
  const pollRes = await query('SELECT * FROM polls WHERE id = $1', [pollId], dbConfig);
  const row = pollRes.rows[0];
  if (!row) return null;

  const { optionsByPoll, countsByPoll } = await fetchOptionsAndCounts(
    (sql, params) => query(sql, params, dbConfig),
    [row.id]
  );

  return mapPollRow(row, optionsByPoll.get(row.id) || [], countsByPoll.get(row.id) || new Map());
}

export async function updateDraftPoll(pollId, updates, dbConfig = config.db) {
  return withTransaction(async (client) => {
    const existingRes = await client.query('SELECT * FROM polls WHERE id = $1 FOR UPDATE', [pollId]);
    const existing = existingRes.rows[0];
    if (!existing) return null;

    let options;
    if (updates.options) {
      await client.query('UPDATE polls SET correct_option_id = NULL WHERE id = $1', [pollId]);
      await client.query('DELETE FROM poll_options WHERE poll_id = $1', [pollId]);
      options = [];
      for (let i = 0; i < updates.options.length; i += 1) {
        const optRes = await client.query(
          `INSERT INTO poll_options (poll_id, option_text, display_order)
           VALUES ($1, $2, $3)
           RETURNING id, poll_id, option_text, display_order`,
          [pollId, updates.options[i], i]
        );
        const r = optRes.rows[0];
        options.push({
          id: r.id,
          pollId: r.poll_id,
          optionText: r.option_text,
          displayOrder: r.display_order,
          letter: String.fromCharCode(65 + r.display_order),
        });
      }
    } else {
      const { optionsByPoll } = await fetchOptionsAndCounts(
        (sql, params) => client.query(sql, params),
        [pollId]
      );
      options = optionsByPoll.get(pollId) || [];
    }

    const questionText = updates.questionText ?? existing.question_text;
    const correctAnswerEnabled = updates.correctAnswerEnabled ?? existing.correct_answer_enabled;
    const responseTimerSeconds =
      updates.responseTimerSeconds !== undefined
        ? updates.responseTimerSeconds
        : existing.response_timer_seconds;
    const anonymousResponses = updates.anonymousResponses ?? existing.anonymous_responses;

    let correctOptionId = existing.correct_option_id;
    if (!correctAnswerEnabled) {
      correctOptionId = null;
    } else if (updates.correctOptionIndex !== undefined && options[updates.correctOptionIndex]) {
      correctOptionId = options[updates.correctOptionIndex].id;
    } else if (updates.options && !options.some((o) => o.id === correctOptionId)) {
      correctOptionId = options[0]?.id || null;
    }

    const updatedRes = await client.query(
      `UPDATE polls
       SET question_text = $1,
           correct_answer_enabled = $2,
           correct_option_id = $3,
           response_timer_seconds = $4,
           anonymous_responses = $5
       WHERE id = $6
       RETURNING *`,
      [questionText, correctAnswerEnabled, correctOptionId, responseTimerSeconds, anonymousResponses, pollId]
    );

    return mapPollRow(updatedRes.rows[0], options, new Map());
  }, dbConfig);
}

export async function updatePollStatus(pollId, status, dbConfig = config.db) {
  const timeClause =
    status === 'published'
      ? 'published_at = COALESCE(published_at, NOW())'
      : status === 'closed'
        ? 'closed_at = NOW()'
        : '';

  const sql = `UPDATE polls SET status = $1${timeClause ? `, ${timeClause}` : ''} WHERE id = $2 RETURNING *`;
  const res = await query(sql, [status, pollId], dbConfig);
  const row = res.rows[0];
  if (!row) return null;

  const { optionsByPoll, countsByPoll } = await fetchOptionsAndCounts(
    (q, params) => query(q, params, dbConfig),
    [pollId]
  );
  return mapPollRow(row, optionsByPoll.get(pollId) || [], countsByPoll.get(pollId) || new Map());
}

export async function recordPollResponseTransactional({ pollId, participantId, optionId }, dbConfig = config.db) {
  return withTransaction(async (client) => {
    const pollRes = await client.query('SELECT * FROM polls WHERE id = $1 FOR SHARE', [pollId]);
    const pollRow = pollRes.rows[0];
    if (!pollRow) return { status: 'POLL_NOT_FOUND' };
    if (pollRow.status !== 'published') return { status: 'POLL_CLOSED' };

    const optRes = await client.query(
      'SELECT id FROM poll_options WHERE id = $1 AND poll_id = $2',
      [optionId, pollId]
    );
    if (optRes.rows.length === 0) return { status: 'INVALID_OPTION' };

    try {
      await client.query(
        `INSERT INTO poll_responses (poll_id, participant_id, option_id)
         VALUES ($1, $2, $3)`,
        [pollId, participantId, optionId]
      );
    } catch (err) {
      if (err?.code === '23505') {
        return { status: 'ALREADY_SUBMITTED' };
      }
      throw err;
    }

    const { optionsByPoll, countsByPoll } = await fetchOptionsAndCounts(
      (q, params) => client.query(q, params),
      [pollId]
    );
    const poll = mapPollRow(pollRow, optionsByPoll.get(pollId) || [], countsByPoll.get(pollId) || new Map());
    return { status: 'RECORDED', poll };
  }, dbConfig);
}

export async function findParticipantResponseOption(pollId, participantId, dbConfig = config.db) {
  if (!pollId || !participantId) return null;
  const res = await query(
    'SELECT option_id FROM poll_responses WHERE poll_id = $1 AND participant_id = $2',
    [pollId, participantId],
    dbConfig
  );
  return res.rows[0]?.option_id || null;
}
