import { AppError } from '../utils/appError.js';

export function validateHealthQuery(req, _res, next) {
  const keys = Object.keys(req.query || {});
  const allowedKeys = new Set(['verbose']);
  const unexpected = keys.filter((k) => !allowedKeys.has(k));

  if (unexpected.length > 0) {
    return next(
      new AppError('Unexpected query parameter(s)', {
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        details: { unexpectedParameters: unexpected },
      })
    );
  }

  if (req.query.verbose !== undefined) {
    const val = String(req.query.verbose).toLowerCase();
    if (val !== 'true' && val !== 'false') {
      return next(
        new AppError('Query parameter "verbose" must be "true" or "false"', {
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          details: { field: 'verbose' },
        })
      );
    }
  }

  return next();
}
