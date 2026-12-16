import mongoose from 'mongoose';
import { Job, toJobDto } from '../models/Job.js';
import {
  assertWithinPayloadLimit,
  validateHandlerPayload,
} from '../schemas/handlerSchemas.js';
import { AppError } from '../utils/AppError.js';
import { recordJobEvent } from './eventService.js';

const SORT_SPEC_MAP = Object.freeze({
  createdAt_desc: { createdAt: -1, _id: -1 },
  createdAt_asc: { createdAt: 1, _id: 1 },
  priority_desc: { priority: -1, createdAt: 1, _id: 1 },
  runAt_asc: { runAt: 1, priority: -1, _id: 1 },
});

/**
 * Create and persist a queued job along with its JOB_CREATED event in a short transaction.
 */
export async function createJob({ userId, input, maxPayloadBytes }) {
  assertWithinPayloadLimit(input.payload, maxPayloadBytes);
  const validatedPayload = validateHandlerPayload(input.type, input.payload);

  const session = await mongoose.startSession();
  let createdJob;

  try {
    await session.withTransaction(async () => {
      const [job] = await Job.create(
        [
          {
            createdBy: userId,
            name: input.name,
            type: input.type,
            payload: validatedPayload,
            status: 'queued',
            priority: input.priority,
            runAt: input.runAt ? new Date(input.runAt) : new Date(),
            maxAttempts: input.maxAttempts,
            backoffMs: input.backoffMs,
            ...(input.idempotencyKey
              ? { idempotencyKey: input.idempotencyKey }
              : {}),
          },
        ],
        { session }
      );

      await recordJobEvent(
        {
          jobId: job._id,
          userId,
          eventType: 'JOB_CREATED',
          message: `Job "${job.name}" queued`,
          attempt: 0,
          generation: 0,
          metadata: { type: job.type, priority: job.priority },
        },
        { session }
      );

      createdJob = job;
    });
  } finally {
    await session.endSession();
  }

  return { job: toJobDto(createdJob), replayed: false };
}

/**
 * List owner-scoped jobs with filtering, allowlisted sorting, and pagination.
 */
export async function listJobs({ userId, filters }) {
  const query = { createdBy: userId };
  if (filters.status) query.status = filters.status;
  if (filters.type) query.type = filters.type;
  if (filters.priority !== undefined) query.priority = filters.priority;

  const sortSpec = SORT_SPEC_MAP[filters.sort] || SORT_SPEC_MAP.createdAt_desc;
  const skip = (filters.page - 1) * filters.limit;

  const [docs, total] = await Promise.all([
    Job.find(query).sort(sortSpec).skip(skip).limit(filters.limit).lean(),
    Job.countDocuments(query),
  ]);

  return {
    jobs: docs.map(toJobDto),
    total,
  };
}

/**
 * Retrieve a single owned job DTO, returning 404 JOB_NOT_FOUND for missing or foreign jobs.
 */
export async function getJobById({ userId, jobId }) {
  const job = await Job.findOne({ _id: jobId, createdBy: userId }).lean();
  if (!job) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found.');
  }
  return toJobDto(job);
}
