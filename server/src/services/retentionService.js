import mongoose from 'mongoose';
import { Job } from '../models/Job.js';
import { JobEvent } from '../models/JobEvent.js';

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Compute cutoff timestamps for terminal job deletion and idempotency key expiration.
 * @param {{ now?: Date, completedDays?: number, deadDays?: number, idempotencyHours?: number }} [options]
 */
export function computeRetentionCutoffs({
  now = new Date(),
  completedDays = 30,
  deadDays = 90,
  idempotencyHours = 24,
} = {}) {
  if (!Number.isInteger(completedDays) || completedDays < 1) {
    throw new Error('completedDays must be an integer >= 1');
  }
  if (!Number.isInteger(deadDays) || deadDays < 1) {
    throw new Error('deadDays must be an integer >= 1');
  }
  if (!Number.isInteger(idempotencyHours) || idempotencyHours < 1) {
    throw new Error('idempotencyHours must be an integer >= 1');
  }

  return {
    completedCutoff: new Date(now.getTime() - completedDays * MS_PER_DAY),
    deadCutoff: new Date(now.getTime() - deadDays * MS_PER_DAY),
    idempotencyCutoff: new Date(now.getTime() - idempotencyHours * MS_PER_HOUR),
  };
}

/**
 * Transactionally delete up to batchSize terminal jobs matching query together with their JobEvents.
 * Guarantees no orphaned JobEvents and never deletes queued/active jobs.
 */
async function deleteTerminalBatch({ query, batchSize }) {
  const candidates = await Job.find(query)
    .select('_id')
    .limit(batchSize)
    .lean();

  if (candidates.length === 0) {
    return { deletedJobs: 0, deletedEvents: 0, hasMore: false };
  }

  const candidateIds = candidates.map((doc) => doc._id);
  const session = await mongoose.startSession();
  let deletedJobs = 0;
  let deletedEvents = 0;

  try {
    await session.withTransaction(async () => {
      deletedJobs = 0;
      deletedEvents = 0;

      const confirmed = await Job.find({
        _id: { $in: candidateIds },
        $and: [query, { status: { $in: ['completed', 'dead'] } }],
      })
        .select('_id')
        .session(session)
        .lean();

      if (confirmed.length === 0) {
        return;
      }

      const terminalIds = confirmed.map((doc) => doc._id);
      const eventsResult = await JobEvent.deleteMany(
        { jobId: { $in: terminalIds } },
        { session }
      );
      const jobsResult = await Job.deleteMany(
        { _id: { $in: terminalIds }, status: { $in: ['completed', 'dead'] } },
        { session }
      );

      deletedEvents = eventsResult.deletedCount ?? 0;
      deletedJobs = jobsResult.deletedCount ?? 0;
    });
  } finally {
    await session.endSession();
  }

  return {
    deletedJobs,
    deletedEvents,
    hasMore: candidates.length === batchSize,
  };
}

async function expireIdempotencyBatch({ cutoff, batchSize }) {
  const candidates = await Job.find({
    idempotencyKey: { $type: 'string' },
    createdAt: { $lte: cutoff },
  })
    .select('_id')
    .limit(batchSize)
    .lean();

  if (candidates.length === 0) {
    return { expiredKeys: 0, hasMore: false };
  }

  const ids = candidates.map((doc) => doc._id);
  const res = await Job.collection.updateMany(
    {
      _id: { $in: ids },
      idempotencyKey: { $type: 'string' },
      createdAt: { $lte: cutoff },
    },
    {
      $unset: {
        idempotencyKey: '',
        requestFingerprint: '',
      },
    }
  );

  return {
    expiredKeys: res.modifiedCount ?? 0,
    hasMore: candidates.length === batchSize,
  };
}

/**
 * Run bounded, idempotent retention cleanup for terminal jobs, their JobEvents,
 * and expired idempotency keys while leaving queued/active jobs untouched.
 */
export async function runRetentionCleanup({
  now = new Date(),
  completedDays = 30,
  deadDays = 90,
  idempotencyHours = 24,
  batchSize = 100,
  batchPauseMs = 50,
  maxBatchesPerPhase = 500,
  logger,
} = {}) {
  const { completedCutoff, deadCutoff, idempotencyCutoff } =
    computeRetentionCutoffs({
      now,
      completedDays,
      deadDays,
      idempotencyHours,
    });

  let deletedCompletedJobs = 0;
  let deletedDeadJobs = 0;
  let deletedEvents = 0;
  let expiredIdempotencyKeys = 0;

  const completedQuery = {
    status: 'completed',
    completedAt: { $lte: completedCutoff },
  };
  for (let i = 0; i < maxBatchesPerPhase; i += 1) {
    const batch = await deleteTerminalBatch({ query: completedQuery, batchSize });
    deletedCompletedJobs += batch.deletedJobs;
    deletedEvents += batch.deletedEvents;
    if (!batch.hasMore) break;
    if (batchPauseMs > 0) await sleep(batchPauseMs);
  }

  const deadQuery = {
    status: 'dead',
    $or: [
      { deadAt: { $lte: deadCutoff } },
      { deadAt: null, updatedAt: { $lte: deadCutoff } },
    ],
  };
  for (let i = 0; i < maxBatchesPerPhase; i += 1) {
    const batch = await deleteTerminalBatch({ query: deadQuery, batchSize });
    deletedDeadJobs += batch.deletedJobs;
    deletedEvents += batch.deletedEvents;
    if (!batch.hasMore) break;
    if (batchPauseMs > 0) await sleep(batchPauseMs);
  }

  for (let i = 0; i < maxBatchesPerPhase; i += 1) {
    const batch = await expireIdempotencyBatch({
      cutoff: idempotencyCutoff,
      batchSize,
    });
    expiredIdempotencyKeys += batch.expiredKeys;
    if (!batch.hasMore) break;
    if (batchPauseMs > 0) await sleep(batchPauseMs);
  }

  const summary = {
    deletedCompletedJobs,
    deletedDeadJobs,
    deletedEvents,
    expiredIdempotencyKeys,
  };

  if (
    deletedCompletedJobs > 0 ||
    deletedDeadJobs > 0 ||
    expiredIdempotencyKeys > 0
  ) {
    logger?.info(summary, 'retention.cleanup_completed');
  } else {
    logger?.debug?.(summary, 'retention.cleanup_noop');
  }

  return summary;
}
