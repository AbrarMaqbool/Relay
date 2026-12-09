import { AppError } from '../utils/appError.js';
import {
  validateSubmitQuestionPayload,
  validateQaVotePayload,
  validateModerateQuestionPayload,
} from '../validators/qa.validator.js';

export function createQaService({
  qaRepository,
  sessionRepository,
  participantRepository,
}) {
  let broadcaster = null;

  function setBroadcaster(fn) {
    broadcaster = typeof fn === 'function' ? fn : null;
  }

  function emit(sessionId, event) {
    if (broadcaster && sessionId) {
      broadcaster(sessionId, event);
    }
  }

  async function requireSessionById(sessionId) {
    const session = await sessionRepository.findById(sessionId);
    if (!session) {
      throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
    }
    return session;
  }

  async function getSessionQaSnapshot(sessionId, { includePending = false } = {}) {
    await requireSessionById(sessionId);
    const questions = await qaRepository.listQuestionsBySession(sessionId, {
      includePending,
    });
    return { questions };
  }

  async function listQuestionsForHost(sessionId) {
    await requireSessionById(sessionId);
    return qaRepository.listQuestionsBySession(sessionId, {
      includePending: true,
    });
  }

  async function listQuestionsForParticipant(code) {
    const session = await sessionRepository.findByCode(code);
    if (!session) {
      throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
    }
    return qaRepository.listQuestionsBySession(session.id, {
      includePending: false,
    });
  }

  async function submitQuestion(sessionId, participantId, payload) {
    const session = await requireSessionById(sessionId);
    if (session.status !== 'open') {
      throw new AppError(
        'Questions can only be submitted while the session is open',
        409,
        'SESSION_NOT_OPEN',
      );
    }

    const participant = await participantRepository.findById(participantId);
    if (!participant || participant.sessionId !== sessionId) {
      throw new AppError('Participant not found in session', 404, 'PARTICIPANT_NOT_FOUND');
    }

    const submitCheck = validateSubmitQuestionPayload(payload);
    if (!submitCheck.ok) {
      throw new AppError(submitCheck.message, { statusCode: 400, code: 'VALIDATION_ERROR' });
    }
    const { questionText, isAnonymous } = submitCheck;
    const moderationRequired = Boolean(session.qaModerationRequired);
    const initialStatus = moderationRequired ? 'pending' : 'published';

    const question = await qaRepository.createQuestion({
      sessionId,
      participantId,
      questionText,
      isAnonymous,
      status: initialStatus,
    });

    if (initialStatus === 'pending') {
      emit(sessionId, {
        type: 'QA_QUESTION_PENDING',
        payload: { question },
        targetRole: 'host',
      });
    } else {
      emit(sessionId, {
        type: 'QA_QUESTION_PUBLISHED',
        payload: { question },
      });
    }

    return { question };
  }

  async function voteQuestion(sessionId, participantId, payload) {
    const session = await requireSessionById(sessionId);
    if (session.status !== 'open') {
      throw new AppError(
        'Upvotes are only allowed while the session is open',
        409,
        'SESSION_NOT_OPEN',
      );
    }

    const participant = await participantRepository.findById(participantId);
    if (!participant || participant.sessionId !== sessionId) {
      throw new AppError('Participant not found in session', 404, 'PARTICIPANT_NOT_FOUND');
    }

    const voteCheck = validateQaVotePayload(payload);
    if (!voteCheck.ok) {
      throw new AppError(voteCheck.message, { statusCode: 400, code: 'VALIDATION_ERROR' });
    }
    const { questionId } = voteCheck;
    const question = await qaRepository.findQuestionById(questionId);
    if (!question || question.sessionId !== sessionId) {
      throw new AppError('Question not found in session', 404, 'QUESTION_NOT_FOUND');
    }

    if (question.status === 'pending' || question.status === 'deleted') {
      throw new AppError(
        'Cannot vote on a question that is not published',
        409,
        'QUESTION_NOT_VOTABLE',
      );
    }

    const result = await qaRepository.recordQaVoteTransactional({
      questionId,
      participantId,
    });

    emit(sessionId, {
      type: 'QA_VOTE_UPDATED',
      payload: {
        questionId,
        upvoteCount: result.upvoteCount,
      },
    });

    return {
      questionId,
      upvoteCount: result.upvoteCount,
      alreadyVoted: result.alreadyVoted,
    };
  }

  async function moderateQuestion(sessionId, questionId, payload) {
    await requireSessionById(sessionId);
    const existing = await qaRepository.findQuestionById(questionId);
    if (!existing || existing.sessionId !== sessionId) {
      throw new AppError('Question not found in session', 404, 'QUESTION_NOT_FOUND');
    }

    const updates = validateModerateQuestionPayload(payload);
    const answeredAt =
      updates.status === 'answered' && !existing.answeredAt
        ? new Date().toISOString()
        : undefined;

    const updated = await qaRepository.updateQuestionModeration(questionId, {
      ...updates,
      answeredAt,
    });

    if (updated.status === 'deleted') {
      emit(sessionId, {
        type: 'QA_QUESTION_DELETED',
        payload: { questionId: updated.id },
      });
    } else if (existing.status === 'pending' && updated.status === 'published') {
      emit(sessionId, {
        type: 'QA_QUESTION_PUBLISHED',
        payload: { question: updated },
      });
    } else {
      emit(sessionId, {
        type: 'QA_QUESTION_UPDATED',
        payload: { question: updated },
      });
    }

    return updated;
  }

  return {
    setBroadcaster,
    getSessionQaSnapshot,
    listQuestionsForHost,
    listQuestionsForParticipant,
    submitQuestion,
    voteQuestion,
    moderateQuestion,
  };
}
