import {
  validateCreatePollPayload,
  validateUpdatePollPayload,
} from '../validators/poll.validator.js';

export function createPollController(pollService) {
  return {
    async list(req, res, next) {
      try {
        const result = await pollService.listSessionPolls(req.hostSession);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async create(req, res, next) {
      try {
        const input = validateCreatePollPayload(req.body);
        const result = await pollService.createPoll(req.hostSession, input);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    },

    async update(req, res, next) {
      try {
        const updates = validateUpdatePollPayload(req.body);
        const result = await pollService.updatePoll(req.hostSession, req.params.pollId, updates);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async publish(req, res, next) {
      try {
        const result = await pollService.publishPoll(req.hostSession, req.params.pollId);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async close(req, res, next) {
      try {
        const result = await pollService.closePoll(req.hostSession, req.params.pollId);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async reveal(req, res, next) {
      try {
        const result = await pollService.revealCorrectAnswer(req.hostSession, req.params.pollId);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  };
}
