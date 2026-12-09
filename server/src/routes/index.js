import { Router } from 'express';
import { createHealthRoutes } from './health.routes.js';
import { createSessionRoutes } from './session.routes.js';
import { createPollRoutes } from './poll.routes.js';
import { createQaController } from '../controllers/qa.controller.js';
import { createQaRouter } from './qa.routes.js';
import { createAnalyticsController } from '../controllers/analytics.controller.js';
import { createAnalyticsRouter } from './analytics.routes.js';

export function createApiRouter({
  healthService,
  sessionService,
  participantService,
  pollService,
  qaService,
  analyticsService,
  qrService,
  requireHostAuth,
}) {
  const router = Router();

  router.use(createHealthRoutes(healthService));
  router.use(
    createSessionRoutes({
      sessionService,
      participantService,
      qrService,
      requireHostAuth,
    })
  );
  router.use(
    createPollRoutes({
      pollService,
      requireHostAuth,
    })
  );
  if (qaService) {
    const qaController = createQaController({ qaService });
    router.use(
      createQaRouter({
        qaController,
        requireHostAuth,
      })
    );
  }
  if (analyticsService) {
    const analyticsController = createAnalyticsController({ analyticsService });
    router.use(
      createAnalyticsRouter({
        analyticsController,
        requireHostAuth,
      })
    );
  }

  return router;
}
