import { Router } from 'express';
import { createDashboardController } from '../controllers/dashboardController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Create /api/dashboard router.
 * @param {{ authenticate: Function }} deps
 */
export function createDashboardRouter({ authenticate }) {
  const router = Router();
  const controller = createDashboardController();

  router.use(authenticate);
  router.get('/stats', asyncHandler(controller.getStats));

  return router;
}
