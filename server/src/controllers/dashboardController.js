import { getDashboardStats } from '../services/dashboardService.js';

export function createDashboardController() {
  return {
    async getStats(req, res) {
      const stats = await getDashboardStats(req.user.id);
      res.status(200).json({
        data: stats,
        meta: { requestId: req.id },
      });
    },
  };
}
