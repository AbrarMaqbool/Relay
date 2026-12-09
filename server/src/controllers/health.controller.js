export function createHealthController(healthService) {
  return {
    getAppHealth(req, res) {
      const verbose = String(req.query.verbose || 'false').toLowerCase() === 'true';
      const body = healthService.getApplicationHealth({ verbose });
      res.status(200).json(body);
    },

    async getDbHealth(_req, res, next) {
      try {
        const { statusCode, body } = await healthService.getDatabaseHealth();
        res.status(statusCode).json(body);
      } catch (err) {
        next(err);
      }
    },
  };
}
