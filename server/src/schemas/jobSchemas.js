import mongoose from 'mongoose';
import { z } from 'zod';
import { JOB_STATUSES, JOB_TYPES } from '../models/Job.js';
import { AppError } from '../utils/AppError.js';

export const JOB_SORT_OPTIONS = [
  'createdAt_desc',
  'createdAt_asc',
  'priority_desc',
  'runAt_asc',
];

export const createJobSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'Job name must be at least 3 characters.')
      .max(120, 'Job name must be at most 120 characters.'),
    type: z.enum(JOB_TYPES),
    payload: z.record(z.string(), z.unknown()),
    priority: z.number().int().min(1).max(5).optional().default(3),
    runAt: z.iso.datetime({ offset: true }).optional(),
    maxAttempts: z.number().int().min(1).max(5).optional().default(3),
    backoffMs: z.number().int().min(100).max(60000).optional().default(2000),
    idempotencyKey: z
      .string()
      .trim()
      .min(1, 'Idempotency key cannot be blank.')
      .max(128, 'Idempotency key must be at most 128 characters.')
      .optional(),
  })
  .strict();

export const listJobsQuerySchema = z
  .object({
    status: z.enum(JOB_STATUSES).optional(),
    type: z.enum(JOB_TYPES).optional(),
    priority: z.coerce.number().int().min(1).max(5).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    sort: z.enum(JOB_SORT_OPTIONS).optional().default('createdAt_desc'),
  })
  .strict();

export const listEventsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  })
  .strict();

/**
 * Middleware validating an ObjectId route parameter with INVALID_ID error code.
 * @param {string} paramName
 */
export function validateObjectIdParam(paramName) {
  return (req, _res, next) => {
    const value = req.params?.[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(400, 'INVALID_ID', `Invalid ${paramName}.`));
    }
    return next();
  };
}
