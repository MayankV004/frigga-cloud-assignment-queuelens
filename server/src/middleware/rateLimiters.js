import { rateLimit } from 'express-rate-limit';

function createLimitHandler(message) {
  return (req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message,
        details: [],
        requestId: req.id,
      },
    });
  };
}

/**
 * Create rate limiters honoring RATE_LIMIT_ENABLED and the standard JSON error envelope.
 * @param {{ RATE_LIMIT_ENABLED: boolean }} env
 */
export function createRateLimiters(env) {
  const skip = () => !env.RATE_LIMIT_ENABLED;

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    handler: createLimitHandler(
      'Too many authentication attempts. Please try again later.'
    ),
  });

  const jobCreateLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    handler: createLimitHandler(
      'Too many job creation requests. Please try again shortly.'
    ),
  });

  return { authLimiter, jobCreateLimiter };
}
