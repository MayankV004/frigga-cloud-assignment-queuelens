import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Job } from '../models/Job.js';
import { recordJobEvent } from '../services/eventService.js';

/**
 * Atomically claim the next due queued job inside a short MongoDB transaction.
 * Preserves startedAt if already set by a prior attempt.
 * @param {{ workerId: string, leaseMs: number, now?: Date }} options
 */
export async function claimNextJob({ workerId, leaseMs, now = new Date() }) {
  const lockToken = crypto.randomUUID();
  const lockedUntil = new Date(now.getTime() + leaseMs);

  const session = await mongoose.startSession();
  let claimed = null;

  try {
    await session.withTransaction(async () => {
      claimed = null;

      const doc = await Job.findOneAndUpdate(
        { status: 'queued', runAt: { $lte: now } },
        [
          {
            $set: {
              status: 'active',
              lockedBy: workerId,
              lockToken,
              lockedUntil,
              attemptsMade: { $add: ['$attemptsMade', 1] },
              startedAt: { $ifNull: ['$startedAt', now] },
            },
          },
        ],
        {
          sort: { priority: -1, createdAt: 1 },
          returnDocument: 'after',
          updatePipeline: true,
          session,
        }
      ).select('+lockToken');

      if (!doc) {
        return;
      }

      await recordJobEvent(
        {
          jobId: doc._id,
          userId: doc.createdBy,
          eventType: 'JOB_CLAIMED',
          message: `Claimed by ${workerId} (attempt ${doc.attemptsMade}/${doc.maxAttempts})`,
          attempt: doc.attemptsMade,
          generation: doc.retryGeneration,
          metadata: { workerId },
        },
        { session }
      );

      claimed = doc;
    });
  } finally {
    await session.endSession();
  }

  return claimed;
}
