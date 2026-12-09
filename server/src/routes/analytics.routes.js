import { Router } from 'express';

export function createAnalyticsRouter({ analyticsController, requireHostAuth }) {
  const router = Router();

  router.get('/sessions/:id/results', requireHostAuth, analyticsController.getResults);
  router.get('/sessions/:id/export', requireHostAuth, analyticsController.exportCsv);

  return router;
}
