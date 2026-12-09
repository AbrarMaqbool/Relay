import { AppError } from '../utils/appError.js';
import { isValidUuid } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import {
  createPollWithOptions,
  findParticipantResponseOption,
  findPollById,
  listPollsBySession,
  recordPollResponseTransactional,
  updateDraftPoll,
  updatePollStatus,
} from '../repositories/poll.repository.js';

export function sanitizePollForParticipant(poll, { includeResults = false, includeCorrect = false } = {}) {
  if (!poll) return null;
  return {
    id: poll.id,
    sessionId: poll.sessionId,
    questionText: poll.questionText,
    status: poll.status,
    correctAnswerEnabled: poll.correctAnswerEnabled,
    correctOptionId: includeCorrect && poll.correctAnswerEnabled ? poll.correctOptionId : null,
    responseTimerSeconds: poll.responseTimerSeconds,
    anonymousResponses: poll.anonymousResponses,
    publishedAt: poll.publishedAt,
    closedAt: poll.closedAt,
    options: poll.options,
    ...(includeResults
      ? { totalResponses: poll.totalResponses, results: poll.results }
      : {}),
  };
}

export function createPollService({
  repo = {
    createPollWithOptions,
    listPollsBySession,
    findPollById,
    updateDraftPoll,
    updatePollStatus,
    recordPollResponseTransactional,
    findParticipantResponseOption,
  },
  broadcaster = null,
} = {}) {
  let activeBroadcaster = broadcaster;
  const pollTimers = new Map();

  function clearPollTimer(pollId) {
    const timer = pollTimers.get(pollId);
    if (timer) {
      clearTimeout(timer);
      pollTimers.delete(pollId);
    }
  }

  function broadcast(sessionId, eventType, payload, options = {}) {
    if (activeBroadcaster && typeof activeBroadcaster.broadcastEvent === 'function') {
      activeBroadcaster.broadcastEvent(sessionId, eventType, payload, options);
    }
  }

  async function requireOwnedPoll(sessionId, pollId) {
    if (!isValidUuid(pollId)) {
      throw new AppError('Invalid poll ID format', { statusCode: 400, code: 'INVALID_POLL_ID' });
    }
    const poll = await repo.findPollById(pollId);
    if (!poll || poll.sessionId !== sessionId) {
      throw new AppError('Poll not found in this Session', {
        statusCode: 404,
        code: 'POLL_NOT_FOUND',
      });
    }
    return poll;
  }

  return {
    setBroadcaster(nextBroadcaster) {
      activeBroadcaster = nextBroadcaster;
    },

    async listSessionPolls(session) {
      const polls = await repo.listPollsBySession(session.id);
      return { polls };
    },

    async createPoll(session, input) {
      const poll = await repo.createPollWithOptions({
        sessionId: session.id,
        ...input,
      });
      logger.info('Poll created', { sessionId: session.id, pollId: poll.id });
      return { poll };
    },

    async updatePoll(session, pollId, updates) {
      const existing = await requireOwnedPoll(session.id, pollId);
      if (existing.status !== 'draft') {
        throw new AppError('Only draft Polls can be edited', {
          statusCode: 409,
          code: 'POLL_NOT_EDITABLE',
        });
      }
      const updated = await repo.updateDraftPoll(pollId, updates);
      return { poll: updated };
    },

    async publishPoll(session, pollId) {
      const target = await requireOwnedPoll(session.id, pollId);
      if (target.status === 'closed') {
        throw new AppError('Closed Polls cannot be re-published', {
          statusCode: 409,
          code: 'INVALID_POLL_STATE',
        });
      }

      // Close any currently published Poll in this Session so one Poll is active at a time
      const allPolls = await repo.listPollsBySession(session.id);
      for (const other of allPolls) {
        if (other.id !== pollId && other.status === 'published') {
          clearPollTimer(other.id);
          const closedOther = await repo.updatePollStatus(other.id, 'closed');
          if (closedOther) {
            broadcast(session.id, 'POLL_CLOSED', {
              pollId: closedOther.id,
              closedAt: closedOther.closedAt,
              totalResponses: closedOther.totalResponses,
              results: closedOther.results,
            }, { roles: ['host'] });
            broadcast(session.id, 'POLL_CLOSED', {
              pollId: closedOther.id,
              closedAt: closedOther.closedAt,
              ...(session.showResultsAutomatically
                ? { totalResponses: closedOther.totalResponses, results: closedOther.results }
                : {}),
            }, { roles: ['participant'] });
          }
        }
      }

      const published = await repo.updatePollStatus(pollId, 'published');
      logger.info('Poll published', { sessionId: session.id, pollId: published.id });

      broadcast(session.id, 'POLL_PUBLISHED', { poll: published }, { roles: ['host'] });
      broadcast(
        session.id,
        'POLL_PUBLISHED',
        { poll: sanitizePollForParticipant(published, { includeResults: false, includeCorrect: false }) },
        { roles: ['participant'] }
      );

      // Schedule automatic closure if responseTimerSeconds > 0
      clearPollTimer(published.id);
      if (published.responseTimerSeconds && published.responseTimerSeconds > 0) {
        const timer = setTimeout(() => {
          this.closePoll(session, published.id).catch((err) => {
            logger.error('Failed to auto-close expired Poll', {
              pollId: published.id,
              message: err.message,
            });
          });
        }, published.responseTimerSeconds * 1000);
        timer.unref?.();
        pollTimers.set(published.id, timer);
      }

      return { poll: published };
    },

    async closePoll(session, pollId) {
      const existing = await requireOwnedPoll(session.id, pollId);
      if (existing.status === 'draft') {
        throw new AppError('Draft Polls must be published before closing', {
          statusCode: 409,
          code: 'INVALID_POLL_STATE',
        });
      }

      clearPollTimer(pollId);
      const closed = existing.status === 'closed' ? existing : await repo.updatePollStatus(pollId, 'closed');
      logger.info('Poll closed', { sessionId: session.id, pollId: closed.id });

      broadcast(
        session.id,
        'POLL_CLOSED',
        {
          pollId: closed.id,
          closedAt: closed.closedAt,
          totalResponses: closed.totalResponses,
          results: closed.results,
        },
        { roles: ['host'] }
      );
      broadcast(
        session.id,
        'POLL_CLOSED',
        {
          pollId: closed.id,
          closedAt: closed.closedAt,
          ...(session.showResultsAutomatically
            ? { totalResponses: closed.totalResponses, results: closed.results }
            : {}),
        },
        { roles: ['participant'] }
      );

      return { poll: closed };
    },

    async revealCorrectAnswer(session, pollId) {
      const poll = await requireOwnedPoll(session.id, pollId);
      if (!poll.correctAnswerEnabled || !poll.correctOptionId) {
        throw new AppError('This Poll does not have a correct answer configured', {
          statusCode: 409,
          code: 'CORRECT_ANSWER_NOT_CONFIGURED',
        });
      }

      broadcast(session.id, 'POLL_CORRECT_ANSWER_REVEALED', {
        pollId: poll.id,
        correctOptionId: poll.correctOptionId,
        totalResponses: poll.totalResponses,
        results: poll.results,
      });

      return {
        pollId: poll.id,
        correctOptionId: poll.correctOptionId,
        results: poll.results,
      };
    },

    async submitResponse({ session, participant, pollId, optionId }) {
      const existing = await repo.findPollById(pollId);
      if (!existing || existing.sessionId !== session.id) {
        return { ok: false, code: 'POLL_NOT_FOUND', message: 'Poll not found in this Session.' };
      }

      const outcome = await repo.recordPollResponseTransactional({
        pollId,
        participantId: participant.id,
        optionId,
      });

      if (outcome.status === 'POLL_NOT_FOUND') {
        return { ok: false, code: 'POLL_NOT_FOUND', message: 'Poll not found.' };
      }
      if (outcome.status === 'POLL_CLOSED') {
        return { ok: false, code: 'POLL_CLOSED', message: 'This Poll is no longer accepting responses.' };
      }
      if (outcome.status === 'INVALID_OPTION') {
        return { ok: false, code: 'INVALID_OPTION', message: 'Selected option does not belong to this Poll.' };
      }
      if (outcome.status === 'ALREADY_SUBMITTED') {
        return { ok: false, code: 'ALREADY_SUBMITTED', message: 'You have already submitted a response for this Poll.' };
      }

      const updatedPoll = outcome.poll;
      const resultsPayload = {
        pollId: updatedPoll.id,
        responseCount: updatedPoll.totalResponses,
        results: updatedPoll.results,
      };

      // Always broadcast live aggregate updates to the Host
      broadcast(session.id, 'POLL_RESULTS_UPDATED', resultsPayload, { roles: ['host'] });

      // Only broadcast live results to Participants when permitted by Session settings
      if (session.showResultsAutomatically) {
        broadcast(session.id, 'POLL_RESULTS_UPDATED', resultsPayload, { roles: ['participant'] });
      }

      return {
        ok: true,
        pollId: updatedPoll.id,
        optionId,
        resultsPayload,
      };
    },

    async getSessionPollSnapshot(session, role, participantId = null) {
      const polls = await repo.listPollsBySession(session.id);
      const published = polls.find((p) => p.status === 'published');
      const latestClosed = [...polls].reverse().find((p) => p.status === 'closed');
      const activePoll = published || latestClosed || null;

      if (!activePoll) {
        return { activePoll: null, myResponseOptionId: null };
      }

      if (role === 'host') {
        return { activePoll, myResponseOptionId: null, polls };
      }

      const myResponseOptionId = await repo.findParticipantResponseOption(activePoll.id, participantId);
      const includeResults = Boolean(session.showResultsAutomatically && (myResponseOptionId || activePoll.status === 'closed'));
      return {
        activePoll: sanitizePollForParticipant(activePoll, { includeResults, includeCorrect: false }),
        myResponseOptionId,
      };
    },

    shutdownTimers() {
      for (const timer of pollTimers.values()) {
        clearTimeout(timer);
      }
      pollTimers.clear();
    },
  };
}
