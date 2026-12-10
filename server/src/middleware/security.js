import cors from 'cors';
import helmet from 'helmet';
import { AppError } from '../utils/appError.js';

export function createSecurityMiddleware(appConfig) {
  const helmetMiddleware = helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
        upgradeInsecureRequests: null,
      },
    },
    crossOriginEmbedderPolicy: false,
  });

  const allowedOrigins = appConfig.corsOrigins || [];
  const corsMiddleware = cors({
    origin(origin, callback) {
      // Allow same-origin / non-browser clients (no Origin header)
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.length > 0) {
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(
          new AppError('Origin is not allowed by CORS policy', {
            statusCode: 403,
            code: 'CORS_ORIGIN_DENIED',
          })
        );
      }
      // In development/test with no explicit allowlist, permit LAN/localhost browser access
      if (!appConfig.isProduction) {
        return callback(null, true);
      }
      return callback(
        new AppError('Cross-origin requests require CORS_ORIGINS in production', {
          statusCode: 403,
          code: 'CORS_ORIGIN_DENIED',
        })
      );
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Requests from the app's own pages are same-origin, not cross-origin, so they
  // never need a CORS allowlist entry (browsers still send Origin on POST/PATCH).
  const corsUnlessSameOrigin = (req, res, next) => {
    if (isSameOrigin(req)) return next();
    return corsMiddleware(req, res, next);
  };

  return [helmetMiddleware, corsUnlessSameOrigin];
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  let originHost;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const hosts = [req.headers.host, req.headers['x-forwarded-host']]
    .filter(Boolean)
    .flatMap((value) => String(value).split(','))
    .map((value) => value.trim().toLowerCase());
  return hosts.includes(originHost);
}
