import { AppError } from '../utils/AppError.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Verify Origin (or Referer when Origin is absent) matches APP_ORIGIN on state-changing requests.
 * @param {{ APP_ORIGIN: string }} env
 */
export function createRequireSameOrigin(env) {
  return (req, _res, next) => {
    if (!UNSAFE_METHODS.has(req.method)) {
      return next();
    }

    const origin = req.get('origin');
    if (origin) {
      if (origin !== env.APP_ORIGIN) {
        return next(new AppError(403, 'FORBIDDEN', 'Untrusted request origin.'));
      }
      return next();
    }

    const referer = req.get('referer');
    if (referer) {
      try {
        if (new URL(referer).origin !== env.APP_ORIGIN) {
          return next(new AppError(403, 'FORBIDDEN', 'Untrusted request origin.'));
        }
      } catch {
        return next(new AppError(403, 'FORBIDDEN', 'Untrusted request origin.'));
      }
    }

    return next();
  };
}
