import { Router } from 'express';
import { validateHealthQuery } from '../middleware/validate.js';
import { createHealthController } from '../controllers/health.controller.js';

export function createHealthRoutes(healthService) {
  const router = Router();
  const controller = createHealthController(healthService);

  router.get('/health', validateHealthQuery, controller.getAppHealth);
  router.get('/health/db', validateHealthQuery, controller.getDbHealth);

  return router;
}
