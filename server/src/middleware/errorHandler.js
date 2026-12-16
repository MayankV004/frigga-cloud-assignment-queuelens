import { ZodError } from 'zod';
import { logger } from '../utils/logger.js';

/**
 * Normalize errors into the standard QueueLens JSON error contract.
 */
export function errorHandler(err, req, res, _next) {
  const requestId = req.id;

  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds the maximum allowed size.',
        details: [],
        requestId,
      },
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
        requestId,
      },
    });
  }

  if (err?.name === 'AppError' && Number.isInteger(err.statusCode)) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details ?? [],
        requestId,
      },
    });
  }

  logger.error({ err, requestId }, 'api.unhandled_error');

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
      details: [],
      requestId,
    },
  });
}
