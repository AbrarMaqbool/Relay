import { Router } from 'express';
import { createPollController } from '../controllers/poll.controller.js';
import { createHostAuthMiddleware } from '../middleware/hostAuth.js';

export function createPollRoutes({
  pollService,
  requireHostAuth = createHostAuthMiddleware(),
}) {
  const router = Router();
  const controller = createPollController(pollService);

  router.get('/sessions/:id/polls', requireHostAuth, controller.list);
  router.post('/sessions/:id/polls', requireHostAuth, controller.create);
  router.patch('/sessions/:id/polls/:pollId', requireHostAuth, controller.update);
  router.post('/sessions/:id/polls/:pollId/publish', requireHostAuth, controller.publish);
  router.post('/sessions/:id/polls/:pollId/close', requireHostAuth, controller.close);
  router.post('/sessions/:id/polls/:pollId/reveal', requireHostAuth, controller.reveal);

  return router;
}
