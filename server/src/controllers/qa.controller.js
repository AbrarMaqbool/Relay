export function createQaController({ qaService }) {
  async function listHostQuestions(req, res, next) {
    try {
      const questions = await qaService.listQuestionsForHost(req.params.id);
      res.status(200).json({ questions });
    } catch (error) {
      next(error);
    }
  }

  async function moderateQuestion(req, res, next) {
    try {
      const question = await qaService.moderateQuestion(
        req.params.id,
        req.params.questionId,
        req.body,
      );
      res.status(200).json({ question });
    } catch (error) {
      next(error);
    }
  }

  async function listParticipantQuestions(req, res, next) {
    try {
      const questions = await qaService.listQuestionsForParticipant(req.params.code);
      res.status(200).json({ questions });
    } catch (error) {
      next(error);
    }
  }

  return {
    listHostQuestions,
    moderateQuestion,
    listParticipantQuestions,
  };
}
