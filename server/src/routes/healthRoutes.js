import { Router } from 'express';

/**
 * Build health check routes.
 * @param {{ isReady: () => Promise<boolean> }} deps
 */
export function createHealthRouter({ isReady }) {
  const router = Router();

  router.get('/live', (req, res) => {
    res.status(200).json({
      data: { status: 'alive' },
      meta: { requestId: req.id },
    });
  });

  router.get('/ready', async (req, res, next) => {
    try {
      const ready = await isReady();
      if (!ready) {
        return res.status(503).json({
          error: {
            code: 'NOT_READY',
            message: 'Service is not ready.',
            details: [],
            requestId: req.id,
          },
        });
      }

      return res.status(200).json({
        data: { status: 'ready' },
        meta: { requestId: req.id },
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
