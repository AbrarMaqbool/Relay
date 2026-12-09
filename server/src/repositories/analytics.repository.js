import { query } from '../config/database.js';

export async function getSessionSummaryCounts(sessionId) {
  const { rows } = await query(
    `SELECT
       (SELECT COUNT(*)::int FROM participants WHERE session_id = $1) AS total_participants,
       (SELECT COUNT(*)::int FROM polls WHERE session_id = $1) AS total_polls,
       (SELECT COUNT(*)::int FROM polls WHERE session_id = $1 AND status = 'closed') AS completed_polls,
       (SELECT COUNT(*)::int FROM poll_responses pr
         INNER JOIN polls p ON p.id = pr.poll_id
         WHERE p.session_id = $1) AS total_poll_responses,
       (SELECT COUNT(*)::int FROM qa_questions WHERE session_id = $1 AND status <> 'deleted') AS total_questions,
       (SELECT COUNT(*)::int FROM qa_questions WHERE session_id = $1 AND status = 'answered') AS answered_questions,
       (SELECT COUNT(*)::int FROM qa_questions WHERE session_id = $1 AND status = 'pending') AS pending_questions,
       (SELECT COUNT(*)::int FROM qa_questions WHERE session_id = $1 AND status = 'published') AS published_questions`,
    [sessionId],
  );
  const r = rows[0] || {};
  return {
    totalParticipants: r.total_participants ?? 0,
    totalPolls: r.total_polls ?? 0,
    completedPolls: r.completed_polls ?? 0,
    totalPollResponses: r.total_poll_responses ?? 0,
    totalQuestions: r.total_questions ?? 0,
    answeredQuestions: r.answered_questions ?? 0,
    pendingQuestions: r.pending_questions ?? 0,
    publishedQuestions: r.published_questions ?? 0,
  };
}

export async function getPollAnalyticsBySession(sessionId) {
  const { rows: pollRows } = await query(
    `SELECT id, question_text, status, created_at, closed_at
     FROM polls
     WHERE session_id = $1
     ORDER BY created_at ASC`,
    [sessionId],
  );

  if (pollRows.length === 0) return [];

  const { rows: optionRows } = await query(
    `SELECT
       po.id,
       po.poll_id,
       po.option_text,
       po.option_order,
       po.is_correct,
       COUNT(pr.id)::int AS vote_count
     FROM poll_options po
     INNER JOIN polls p ON p.id = po.poll_id
     LEFT JOIN poll_responses pr ON pr.option_id = po.id
     WHERE p.session_id = $1
     GROUP BY po.id
     ORDER BY po.option_order ASC`,
    [sessionId],
  );

  const optionsByPoll = new Map();
  for (const opt of optionRows) {
    if (!optionsByPoll.has(opt.poll_id)) {
      optionsByPoll.set(opt.poll_id, []);
    }
    optionsByPoll.get(opt.poll_id).push(opt);
  }

  return pollRows.map((poll) => {
    const opts = optionsByPoll.get(poll.id) || [];
    const totalResponses = opts.reduce((sum, o) => sum + (o.vote_count ?? 0), 0);
    return {
      id: poll.id,
      questionText: poll.question_text,
      status: poll.status,
      createdAt: poll.created_at,
      closedAt: poll.closed_at,
      totalResponses,
      options: opts.map((o) => ({
        id: o.id,
        optionText: o.option_text,
        optionOrder: o.option_order,
        isCorrect: Boolean(o.is_correct),
        voteCount: o.vote_count ?? 0,
        percentage:
          totalResponses > 0 ? Number(((o.vote_count / totalResponses) * 100).toFixed(1)) : 0,
      })),
    };
  });
}

export async function getQaAnalyticsBySession(sessionId) {
  const { rows } = await query(
    `SELECT
       q.id,
       q.question_text,
       q.is_anonymous,
       q.status,
       q.is_pinned,
       q.answer_text,
       q.created_at,
       q.answered_at,
       p.display_name AS participant_name,
       COUNT(v.id)::int AS upvote_count
     FROM qa_questions q
     LEFT JOIN participants p ON p.id = q.participant_id
     LEFT JOIN qa_votes v ON v.question_id = q.id
     WHERE q.session_id = $1
       AND q.status <> 'deleted'
     GROUP BY q.id, p.display_name
     ORDER BY q.is_pinned DESC, upvote_count DESC, q.created_at DESC`,
    [sessionId],
  );

  return rows.map((r) => ({
    id: r.id,
    questionText: r.question_text,
    isAnonymous: Boolean(r.is_anonymous),
    authorLabel: r.is_anonymous ? 'Anonymous' : r.participant_name || 'Participant',
    status: r.status,
    isPinned: Boolean(r.is_pinned),
    answerText: r.answer_text || '',
    upvoteCount: r.upvote_count ?? 0,
    createdAt: r.created_at,
    answeredAt: r.answered_at,
  }));
}
