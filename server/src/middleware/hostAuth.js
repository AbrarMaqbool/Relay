import { AppError } from '../utils/appError.js';
import { isValidUuid, verifyTokenHash } from '../utils/crypto.js';
import { findSessionByIdWithAuth } from '../repositories/session.repository.js';

export function extractBearerToken(req) {
  const authHeader = req.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (match && match[1]) {
    return match[1].trim();
  }
  const altHeader = req.get('x-host-token');
  return altHeader ? altHeader.trim() : '';
}

export function createHostAuthMiddleware({ findById = findSessionByIdWithAuth } = {}) {
  return async function requireHostAuth(req, _res, next) {
    try {
      const sessionId = req.params.id;
      if (!isValidUuid(sessionId)) {
        return next(
          new AppError('Invalid session ID format', {
            statusCode: 400,
            code: 'INVALID_SESSION_ID',
          })
        );
      }

      const token = extractBearerToken(req);
      if (!token) {
        return next(
          new AppError('Host authorization credential is required', {
            statusCode: 401,
            code: 'HOST_AUTH_REQUIRED',
          })
        );
      }

      const session = await findById(sessionId);
      if (!session) {
        return next(
          new AppError('Session not found', {
            statusCode: 404,
            code: 'SESSION_NOT_FOUND',
          })
        );
      }

      if (!verifyTokenHash(token, session.hostTokenHash)) {
        return next(
          new AppError('Invalid host credential for this Session', {
            statusCode: 403,
            code: 'HOST_AUTH_INVALID',
          })
        );
      }

      // Attach verified session metadata without exposing hostTokenHash
      const { hostTokenHash: _redacted, ...safeSession } = session;
      req.hostSession = safeSession;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
