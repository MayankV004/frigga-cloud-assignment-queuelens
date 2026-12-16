import { Router } from 'express';
import { createAuthController } from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../schemas/authSchemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Create /api/auth router.
 * @param {{ env: any, authenticate: Function, authLimiter: Function }} deps
 */
export function createAuthRouter({ env, authenticate, authLimiter }) {
  const router = Router();
  const controller = createAuthController(env);

  router.post(
    '/register',
    authLimiter,
    validate({ body: registerSchema }),
    asyncHandler(controller.register)
  );

  router.post(
    '/login',
    authLimiter,
    validate({ body: loginSchema }),
    asyncHandler(controller.login)
  );

  router.post('/logout', authenticate, asyncHandler(controller.logout));

  router.get('/me', authenticate, asyncHandler(controller.me));

  return router;
}
