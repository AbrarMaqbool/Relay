import { query, withTransaction } from '../config/database.js';
import { config } from '../config/env.js';

function mapQuestionRow(row) {
  if (!row) return null;
  const isAnonymous = Boolean(row.is_anonymous);
  return {
    id: row.id,
    sessionId: row.session_id,
    participantId: isAnonymous ? null : row.participant_id,
    authorLabel: isAnonymous ? 'Anonymous' : row.participant_display_name || 'Anonymous',
    isAnonymous,
    questionText: row.question_text,
    status: row.status,
    isPinned: Boolean(row.is_pinned),
    answerText: row.answer_text || '',
    upvotes: Number(row.upvotes ?? 0),
    hasVoted: Boolean(row.has_voted ?? false),
    createdAt: row.created_at,
    answeredAt: row.answered_at,
  };
}

export async function createQuestion(
  { sessionId, participantId, questionText, isAnonymous, status },
  dbConfig = config.db
) {
  const res = await query(
    `INSERT INTO qa_questions (session_id, participant_id, question_text, is_anonymous, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [sessionId, participantId, questionText, isAnonymous, status],
    dbConfig
  );
  const row = res.rows[0];
  let displayName = null;
  if (!isAnonymous && participantId) {
    const pRes = await query('SELECT display_name FROM participants WHERE id = $1', [participantId], dbConfig);
    displayName = pRes.rows[0]?.display_name || null;
  }
  return mapQuestionRow({ ...row, participant_display_name: displayName, upvotes: 0, has_voted: false });
}

export async function listQuestionsBySession(
  sessionId,
  { includePending = false, participantId = null } = {},
  dbConfig = config.db
) {
  const statusFilter = includePending
    ? `q.status IN ('pending', 'published', 'answered')`
    : `q.status IN ('published', 'answered')`;

  const res = await query(
    `SELECT q.*,
            p.display_name AS participant_display_name,
            COALESCE(v.vote_count, 0)::int AS upvotes,
            EXISTS (
              SELECT 1 FROM qa_votes mv
              WHERE mv.question_id = q.id AND mv.participant_id = $2
            ) AS has_voted
     FROM qa_questions q
     LEFT JOIN participants p ON p.id = q.participant_id
     LEFT JOIN (
       SELECT question_id, COUNT(*)::int AS vote_count
       FROM qa_votes
       GROUP BY question_id
     ) v ON v.question_id = q.id
     WHERE q.session_id = $1 AND ${statusFilter}
     ORDER BY q.is_pinned DESC, upvotes DESC, q.created_at DESC`,
    [sessionId, participantId],
    dbConfig
  );

  return res.rows.map(mapQuestionRow);
}

export async function findQuestionById(questionId, dbConfig = config.db) {
  const res = await query(
    `SELECT q.*,
            p.display_name AS participant_display_name,
            COALESCE((SELECT COUNT(*)::int FROM qa_votes v WHERE v.question_id = q.id), 0) AS upvotes
     FROM qa_questions q
     LEFT JOIN participants p ON p.id = q.participant_id
     WHERE q.id = $1`,
    [questionId],
    dbConfig
  );
  return mapQuestionRow(res.rows[0]);
}

export async function updateQuestionModeration(questionId, updates, dbConfig = config.db) {
  const fields = [];
  const values = [];
  let idx = 1;

  if (updates.status !== undefined) {
    fields.push(`status = $${idx++}`);
    values.push(updates.status);
    if (updates.status === 'answered') {
      fields.push('answered_at = COALESCE(answered_at, NOW())');
    }
  }
  if (updates.isPinned !== undefined) {
    fields.push(`is_pinned = $${idx++}`);
    values.push(updates.isPinned);
  }
  if (updates.answerText !== undefined) {
    fields.push(`answer_text = $${idx++}`);
    values.push(updates.answerText);
  }

  values.push(questionId);
  await query(`UPDATE qa_questions SET ${fields.join(', ')} WHERE id = $${idx}`, values, dbConfig);
  return findQuestionById(questionId, dbConfig);
}

export async function recordQaVoteTransactional({ questionId, participantId }, dbConfig = config.db) {
  return withTransaction(async (client) => {
    const qRes = await client.query('SELECT id, session_id, status FROM qa_questions WHERE id = $1 FOR SHARE', [
      questionId,
    ]);
    const qRow = qRes.rows[0];
    if (!qRow || qRow.status === 'deleted') {
      return { status: 'QUESTION_NOT_FOUND' };
    }
    if (qRow.status === 'pending') {
      return { status: 'QUESTION_NOT_PUBLISHED' };
    }

    try {
      await client.query(
        'INSERT INTO qa_votes (question_id, participant_id) VALUES ($1, $2)',
        [questionId, participantId]
      );
    } catch (err) {
      if (err?.code === '23505') {
        return { status: 'ALREADY_VOTED' };
      }
      throw err;
    }

    const countRes = await client.query(
      'SELECT COUNT(*)::int AS upvotes FROM qa_votes WHERE question_id = $1',
      [questionId]
    );

    return {
      status: 'VOTED',
      questionId,
      upvotes: Number(countRes.rows[0]?.upvotes ?? 1),
    };
  }, dbConfig);
}
