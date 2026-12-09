import { AppError } from '../utils/appError.js';
import { generateHostToken, hashToken } from '../utils/crypto.js';
import {
  findParticipantBySessionAndTokenHash,
  findSessionByCode,
  insertParticipant,
  touchParticipantLastSeen,
} from '../repositories/participant.repository.js';
import { logger } from '../utils/logger.js';

function assertJoinableSession(session, code) {
  if (!session) {
    throw new AppError(`No Session found with code "${code}"`, {
      statusCode: 404,
      code: 'SESSION_NOT_FOUND',
    });
  }
  if (session.status !== 'active') {
    const reason =
      session.status === 'draft'
        ? 'This Session has not been published by the Host yet.'
        : 'This Session is closed and no longer accepting Participants.';
    throw new AppError(reason, {
      statusCode: 409,
      code: 'SESSION_NOT_JOINABLE',
      details: { status: session.status },
    });
  }
}

export function createParticipantService({
  repo = {
    findSessionByCode,
    insertParticipant,
    findParticipantBySessionAndTokenHash,
    touchParticipantLastSeen,
  },
  tokenGenerator = generateHostToken,
} = {}) {
  return {
    async getJoinableSession(code) {
      const session = await repo.findSessionByCode(code);
      assertJoinableSession(session, code);
      return { session };
    },

    async joinOrReconnect({ code, displayName, reconnectToken }) {
      const session = await repo.findSessionByCode(code);
      assertJoinableSession(session, code);

      if (reconnectToken) {
        const tokenHash = hashToken(reconnectToken);
        const existing = await repo.findParticipantBySessionAndTokenHash(session.id, tokenHash);
        if (!existing) {
          throw new AppError('Invalid or expired Participant reconnect token for this Session.', {
            statusCode: 401,
            code: 'PARTICIPANT_TOKEN_INVALID',
          });
        }
        const updated = (await repo.touchParticipantLastSeen(existing.id)) || existing;
        logger.info('Participant reconnected', {
          sessionId: session.id,
          participantId: updated.id,
        });
        return {
          statusCode: 200,
          participant: updated,
          session,
          reconnected: true,
        };
      }

      if (!session.allowAnonymousJoining && !displayName) {
        throw new AppError('Display name is required to join this Session.', {
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          details: { fields: { displayName: 'Display name is required for this Session.' } },
        });
      }

      const participantToken = tokenGenerator();
      const participantTokenHash = hashToken(participantToken);
      const participant = await repo.insertParticipant({
        sessionId: session.id,
        displayName: displayName || null,
        participantTokenHash,
      });

      logger.info('Participant joined session', {
        sessionId: session.id,
        participantId: participant.id,
        isAnonymous: participant.isAnonymous,
      });

      return {
        statusCode: 201,
        participant,
        participantToken,
        session,
        reconnected: false,
      };
    },

    async verifyParticipant({ code, participantToken }) {
      if (!participantToken) {
        throw new AppError('Participant credential is required.', {
          statusCode: 401,
          code: 'PARTICIPANT_AUTH_REQUIRED',
        });
      }

      const session = await repo.findSessionByCode(code);
      assertJoinableSession(session, code);

      const existing = await repo.findParticipantBySessionAndTokenHash(
        session.id,
        hashToken(participantToken)
      );
      if (!existing) {
        throw new AppError('Invalid Participant credential for this Session.', {
          statusCode: 401,
          code: 'PARTICIPANT_TOKEN_INVALID',
        });
      }

      const updated = (await repo.touchParticipantLastSeen(existing.id)) || existing;
      return {
        participant: updated,
        session,
      };
    },
  };
}
