import mongoose from 'mongoose';
import { Job } from '../models/Job.js';
import { DEFAULT_MAX_BACKOFF_MS } from '../utils/backoff.js';
import { applyFailureOrExpiryTransition } from './jobTransitions.js';

/**
 * Sweep expired active leases and requeue or dead-letter them inside short transactions.
 */
export async function recoverExpiredLeases({
  batchSize = 20,
  nowFn = () => new Date(),
  now,
  maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
  metrics = null,
  logger,
} = {}) {
  const checkTime = now ?? nowFn();

  const candidates = await Job.find({
    status: 'active',
    lockedUntil: { $lte: checkTime },
  })
    .sort({ lockedUntil: 1 })
    .limit(batchSize)
    .select('_id')
    .lean();

  let recovered = 0;
  let requeued = 0;
  let deadLettered = 0;

  for (const candidate of candidates) {
    const session = await mongoose.startSession();
    let updated = null;

    try {
      await session.withTransaction(async () => {
        updated = null;

        const current = await Job.findOne({
          _id: candidate._id,
          status: 'active',
          lockedUntil: { $lte: checkTime },
        })
          .select('+lockToken')
          .session(session);

        if (!current) {
          return;
        }

        updated = await applyFailureOrExpiryTransition({
          filter: {
            _id: current._id,
            status: 'active',
            lockToken: current.lockToken,
            lockedUntil: { $lte: checkTime },
          },
          job: current,
          now: checkTime,
          reasonEventType: 'LEASE_EXPIRED',
          reasonMessage: `Lease expired for worker ${current.lockedBy || 'unknown'} on attempt ${current.attemptsMade}`,
          errorMessage: 'Worker lease expired before completion.',
          metadata: { previousWorkerId: current.lockedBy ?? null },
          maxBackoffMs,
          session,
        });
      });
    } finally {
      await session.endSession();
    }

    if (updated) {
      recovered += 1;
      if (updated.status === 'queued') {
        requeued += 1;
        metrics?.recordLeaseRecovery({ outcome: 'requeued' });
        metrics?.recordRetry({ type: updated.type });
      } else if (updated.status === 'dead') {
        deadLettered += 1;
        metrics?.recordLeaseRecovery({ outcome: 'dead' });
        metrics?.recordDlq({ type: updated.type, outcome: 'lease_expired' });
      }

      logger?.warn(
        {
          event: 'job.lease_expired',
          jobId: updated._id.toString(),
          nextStatus: updated.status,
          attempt: updated.attemptsMade,
        },
        'job.lease_expired'
      );
    }
  }

  return {
    scanned: candidates.length,
    recovered,
    requeued,
    deadLettered,
  };
}
