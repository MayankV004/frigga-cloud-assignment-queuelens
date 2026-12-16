import mongoose from 'mongoose';
import { Job, toJobDto } from '../models/Job.js';
import {
  assertWithinPayloadLimit,
  validateHandlerPayload,
} from '../schemas/handlerSchemas.js';
import { AppError } from '../utils/AppError.js';
import { computeJobRequestFingerprint } from '../utils/requestFingerprint.js';
import { recordJobEvent } from './eventService.js';

const SORT_SPEC_MAP = Object.freeze({
  createdAt_desc: { createdAt: -1, _id: -1 },
  createdAt_asc: { createdAt: 1, _id: 1 },
  priority_desc: { priority: -1, createdAt: 1, _id: 1 },
  runAt_asc: { runAt: 1, priority: -1, _id: 1 },
});

function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.errorResponse?.code === 11000;
}

function resolveIdempotentMatch(existing, fingerprint) {
  if (existing.requestFingerprint !== fingerprint) {
    throw new AppError(
      409,
      'IDEMPOTENCY_CONFLICT',
      'Idempotency key was already used with different job parameters.'
    );
  }
  return { job: toJobDto(existing), replayed: true };
}

/**
 * Create and persist a queued job along with its JOB_CREATED event in a short transaction.
 * Enforces per-user idempotencyKey + requestFingerprint conflict detection.
 */
export async function createJob({ userId, input, maxPayloadBytes }) {
  assertWithinPayloadLimit(input.payload, maxPayloadBytes);
  const validatedPayload = validateHandlerPayload(input.type, input.payload);

  const fingerprint = input.idempotencyKey
    ? computeJobRequestFingerprint({
        name: input.name,
        type: input.type,
        payload: validatedPayload,
        priority: input.priority,
        maxAttempts: input.maxAttempts,
        backoffMs: input.backoffMs,
        runAt: input.runAt ?? null,
      })
    : null;

  if (input.idempotencyKey) {
    const existing = await Job.findOne({
      createdBy: userId,
      idempotencyKey: input.idempotencyKey,
    })
      .select('+requestFingerprint')
      .lean();

    if (existing) {
      return resolveIdempotentMatch(existing, fingerprint);
    }
  }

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
              ? {
                  idempotencyKey: input.idempotencyKey,
                  requestFingerprint: fingerprint,
                }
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
  } catch (error) {
    if (input.idempotencyKey && isDuplicateKeyError(error)) {
      const concurrent = await Job.findOne({
        createdBy: userId,
        idempotencyKey: input.idempotencyKey,
      })
        .select('+requestFingerprint')
        .lean();

      if (concurrent) {
        return resolveIdempotentMatch(concurrent, fingerprint);
      }
    }
    throw error;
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

/**
 * Manually retry an owned dead job into a new retry generation.
 * Resets payload.failUntilAttempt to 0 if present and clears transient lifecycle fields.
 */
export async function manualRetryJob({ userId, jobId, now = new Date() }) {
  const session = await mongoose.startSession();
  let updatedJob;

  try {
    await session.withTransaction(async () => {
      const existing = await Job.findOne({ _id: jobId, createdBy: userId }).session(
        session
      );

      if (!existing) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found.');
      }

      if (existing.status !== 'dead') {
        throw new AppError(
          409,
          'JOB_NOT_RETRYABLE',
          'Only dead jobs can be manually retried.'
        );
      }

      const setFields = {
        status: 'queued',
        attemptsMade: 0,
        runAt: now,
      };

      if (
        existing.payload &&
        typeof existing.payload === 'object' &&
        Object.hasOwn(existing.payload, 'failUntilAttempt')
      ) {
        setFields['payload.failUntilAttempt'] = 0;
      }

      const updated = await Job.findOneAndUpdate(
        { _id: existing._id, createdBy: userId, status: 'dead' },
        {
          $set: setFields,
          $inc: { retryGeneration: 1 },
          $unset: {
            lockedBy: '',
            lockToken: '',
            lockedUntil: '',
            lastError: '',
            result: '',
            startedAt: '',
            completedAt: '',
            deadAt: '',
          },
        },
        { returnDocument: 'after', session }
      );

      if (!updated) {
        throw new AppError(
          409,
          'JOB_NOT_RETRYABLE',
          'Only dead jobs can be manually retried.'
        );
      }

      await recordJobEvent(
        {
          jobId: updated._id,
          userId,
          eventType: 'MANUAL_RETRY',
          message: `Manual retry queued (generation ${updated.retryGeneration})`,
          attempt: 0,
          generation: updated.retryGeneration,
          metadata: { previousGeneration: existing.retryGeneration },
        },
        { session }
      );

      updatedJob = updated;
    });
  } finally {
    await session.endSession();
  }

  return toJobDto(updatedJob);
}
