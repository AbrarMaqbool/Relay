export function createAnalyticsController({ analyticsService }) {
  async function getResults(req, res, next) {
    try {
      const results = await analyticsService.getSessionResults(req.params.id);
      res.status(200).json(results);
    } catch (error) {
      next(error);
    }
  }

  async function exportCsv(req, res, next) {
    try {
      const { filename, csv } = await analyticsService.exportSessionCsv(req.params.id);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  }

  return {
    getResults,
    exportCsv,
  };
}
