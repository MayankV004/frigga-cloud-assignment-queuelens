import { AppError } from '../utils/AppError.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Verify Origin header matches APP_ORIGIN when present on state-changing requests.
 * @param {{ APP_ORIGIN: string }} env
 */
export function createRequireSameOrigin(env) {
  return (req, _res, next) => {
    if (!UNSAFE_METHODS.has(req.method)) {
      return next();
    }

    const origin = req.get('origin');
    if (origin && origin !== env.APP_ORIGIN) {
      return next(new AppError(403, 'FORBIDDEN', 'Untrusted request origin.'));
    }

    return next();
  };
}
