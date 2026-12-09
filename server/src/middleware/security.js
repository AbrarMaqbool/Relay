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

  return [helmetMiddleware, corsMiddleware];
}
