import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { config as defaultConfig } from './config/env.js';
import { createSecurityMiddleware } from './middleware/security.js';
import { createRequestLogger } from './middleware/requestLogger.js';
import { notFoundHandler } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createHostAuthMiddleware } from './middleware/hostAuth.js';
import { createHealthService } from './services/health.service.js';
import { createSessionService } from './services/session.service.js';
import { createParticipantService } from './services/participant.service.js';
import { createPollService } from './services/poll.service.js';
import { createQrService } from './services/qr.service.js';
import { createQaService } from './services/qa.service.js';
import { createAnalyticsService } from './services/analytics.service.js';
import * as qaRepository from './repositories/qa.repository.js';
import * as analyticsRepository from './repositories/analytics.repository.js';
import * as sessionRepository from './repositories/session.repository.js';
import * as participantRepository from './repositories/participant.repository.js';
import { createApiRouter } from './routes/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CLIENT_DIR = path.resolve(__dirname, '../../client');

export function createApp({
  appConfig = defaultConfig,
  clientDir = DEFAULT_CLIENT_DIR,
  healthService = createHealthService({ appConfig }),
  sessionService = createSessionService(),
  participantService = createParticipantService(),
  pollService = createPollService(),
  qaService = createQaService({ qaRepository, sessionRepository, participantRepository }),
  analyticsService = createAnalyticsService({ analyticsRepository, sessionRepository }),
  qrService = createQrService({ appConfig }),
  requireHostAuth = createHostAuthMiddleware(),
} = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers & CORS
  app.use(createSecurityMiddleware(appConfig));

  // Structured request logging
  app.use(createRequestLogger(appConfig));

  // Body parsing with explicit size limit
  app.use(express.json({ limit: '100kb' }));

  // REST API routes (/api/*)
  app.use(
    '/api',
    createApiRouter({
      healthService,
      sessionService,
      participantService,
      pollService,
      qaService,
      analyticsService,
      qrService,
      requireHostAuth,
    })
  );

  // Return structured 404 JSON for unknown /api/* endpoints before static fallback
  app.use('/api', notFoundHandler);

  // Serve static frontend files (Module 1 client/)
  app.use(
    express.static(clientDir, {
      extensions: ['html'],
    })
  );

  // 404 handler for unknown non-API routes
  app.use(notFoundHandler);

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
