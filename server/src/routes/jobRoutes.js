import { Router } from 'express';
import { createJobController } from '../controllers/jobController.js';
import { validate } from '../middleware/validate.js';
import {
  createJobSchema,
  listEventsQuerySchema,
  listJobsQuerySchema,
  validateObjectIdParam,
} from '../schemas/jobSchemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Create /api/jobs router.
 * @param {{ env: any, authenticate: Function, jobCreateLimiter: Function }} deps
 */
export function createJobRouter({ env, authenticate, jobCreateLimiter }) {
  const router = Router();
  const controller = createJobController(env);

  router.use(authenticate);

  router.post(
    '/',
    jobCreateLimiter,
    validate({ body: createJobSchema }),
    asyncHandler(controller.create)
  );

  router.get(
    '/',
    validate({ query: listJobsQuerySchema }),
    asyncHandler(controller.list)
  );

  router.get(
    '/:jobId',
    validateObjectIdParam('jobId'),
    asyncHandler(controller.getById)
  );

  router.get(
    '/:jobId/events',
    validateObjectIdParam('jobId'),
    validate({ query: listEventsQuerySchema }),
    asyncHandler(controller.listEvents)
  );

  router.post(
    '/:jobId/retry',
    validateObjectIdParam('jobId'),
    asyncHandler(controller.retry)
  );

  return router;
}
