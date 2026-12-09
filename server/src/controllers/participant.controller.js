import { extractBearerToken } from '../middleware/hostAuth.js';
import {
  validateJoinSessionPayload,
  validateSessionCodeParam,
} from '../validators/participant.validator.js';

export function createParticipantController(participantService) {
  return {
    async getJoinableSession(req, res, next) {
      try {
        const code = validateSessionCodeParam(req.params.code);
        const result = await participantService.getJoinableSession(code);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async joinSession(req, res, next) {
      try {
        const code = validateSessionCodeParam(req.params.code);
        const { displayName, reconnectToken: bodyToken } = validateJoinSessionPayload(req.body);
        const headerToken = extractBearerToken(req);
        const reconnectToken = bodyToken || headerToken;

        const { statusCode, ...payload } = await participantService.joinOrReconnect({
          code,
          displayName,
          reconnectToken,
        });
        res.status(statusCode).json(payload);
      } catch (err) {
        next(err);
      }
    },

    async getParticipantMe(req, res, next) {
      try {
        const code = validateSessionCodeParam(req.params.code);
        const participantToken = extractBearerToken(req);
        const result = await participantService.verifyParticipant({ code, participantToken });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
