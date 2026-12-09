import { logger } from '../utils/logger.js';

export function errorHandler(err, req, res, _next) {
  // Handle malformed JSON payloads from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains malformed JSON',
      },
    });
  }

  const statusCode = err.isOperational && err.statusCode ? err.statusCode : 500;
  const code = err.isOperational && err.code ? err.code : 'INTERNAL_ERROR';
  const message =
    statusCode >= 500 && !err.isOperational
      ? 'An unexpected server error occurred'
      : err.message || 'Request failed';

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      method: req.method,
      path: req.path,
      statusCode,
      code,
      message: err.message,
    });
  }

  const payload = {
    error: {
      code,
      message,
    },
  };

  if (err.isOperational && err.details !== undefined) {
    payload.error.details = err.details;
  }

  return res.status(statusCode).json(payload);
}
