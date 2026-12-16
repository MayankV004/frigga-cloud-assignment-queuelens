import { verifySessionToken } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Authenticate requests using the HTTP-only session cookie and authVersion check.
 * @param {{ COOKIE_NAME: string, JWT_SECRET: string }} env
 */
export function createAuthenticate(env) {
  return asyncHandler(async (req, _res, next) => {
    const token = req.cookies?.[env.COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
    }

    req.user = await verifySessionToken(token, env);
    next();
  });
}
