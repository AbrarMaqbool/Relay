import { AppError } from '../utils/appError.js';
import { buildCsvDocument } from '../utils/csv.js';

export function createAnalyticsService({ analyticsRepository, sessionRepository }) {
  async function requireSession(sessionId) {
    const session = await sessionRepository.findById(sessionId);
    if (!session) {
      throw new AppError('Session not found', { statusCode: 404, code: 'SESSION_NOT_FOUND' });
    }
    return session;
  }

  async function getSessionResults(sessionId) {
    const session = await requireSession(sessionId);
    const [summary, polls, qaQuestions] = await Promise.all([
      analyticsRepository.getSessionSummaryCounts(sessionId),
      analyticsRepository.getPollAnalyticsBySession(sessionId),
      analyticsRepository.getQaAnalyticsBySession(sessionId),
    ]);

    const participationRate =
      summary.totalParticipants > 0 && summary.totalPolls > 0
        ? Number(
            ((summary.totalPollResponses / (summary.totalParticipants * summary.totalPolls)) * 100).toFixed(1),
          )
        : 0;

    return {
      session: {
        id: session.id,
        code: session.code,
        title: session.title,
        status: session.status,
        createdAt: session.createdAt,
      },
      summary: {
        ...summary,
        participationRate,
      },
      polls: polls.map((poll) => ({
        ...poll,
        responseRate:
          summary.totalParticipants > 0
            ? Number(((poll.totalResponses / summary.totalParticipants) * 100).toFixed(1))
            : 0,
      })),
      qa: {
        totalQuestions: summary.totalQuestions,
        answeredQuestions: summary.answeredQuestions,
        unansweredQuestions: summary.totalQuestions - summary.answeredQuestions,
        pendingQuestions: summary.pendingQuestions,
        publishedQuestions: summary.publishedQuestions,
        questions: qaQuestions,
      },
    };
  }

  async function exportSessionCsv(sessionId) {
    const results = await getSessionResults(sessionId);
    const headers = [
      'RecordType',
      'SessionCode',
      'SessionTitle',
      'ItemId',
      'QuestionOrPrompt',
      'OptionOrAuthor',
      'Status',
      'CountOrVotes',
      'Percentage',
      'ExtraInfo',
    ];

    const rows = [];

    rows.push([
      'SUMMARY',
      results.session.code,
      results.session.title,
      results.session.id,
      'Session Summary',
      `Participants: ${results.summary.totalParticipants}`,
      results.session.status,
      results.summary.totalPollResponses,
      `${results.summary.participationRate}%`,
      `Polls: ${results.summary.totalPolls}, Q&A: ${results.summary.totalQuestions}`,
    ]);

    for (const poll of results.polls) {
      for (const opt of poll.options) {
        rows.push([
          'POLL_OPTION',
          results.session.code,
          results.session.title,
          poll.id,
          poll.questionText,
          opt.optionText,
          poll.status,
          opt.voteCount,
          `${opt.percentage}%`,
          opt.isCorrect ? 'Correct' : '',
        ]);
      }
    }

    for (const q of results.qa.questions) {
      rows.push([
        'QA_QUESTION',
        results.session.code,
        results.session.title,
        q.id,
        q.questionText,
        q.isAnonymous ? 'Anonymous' : q.authorLabel,
        q.status,
        q.upvoteCount,
        '',
        q.answerText || '',
      ]);
    }

    const csv = buildCsvDocument(headers, rows);
    const safeCode = String(results.session.code || 'session').replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `relay-${safeCode}-results.csv`;

    return { filename, csv };
  }

  return {
    getSessionResults,
    exportSessionCsv,
  };
}
