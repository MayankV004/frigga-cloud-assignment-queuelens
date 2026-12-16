import { Job } from '../models/Job.js';

/**
 * Extend lockedUntil only when status is active and lockedBy + lockToken still match.
 */
export async function extendJobLease({
  jobId,
  workerId,
  lockToken,
  leaseMs,
  now = new Date(),
}) {
  const lockedUntil = new Date(now.getTime() + leaseMs);
  const updated = await Job.findOneAndUpdate(
    {
      _id: jobId,
      status: 'active',
      lockedBy: workerId,
      lockToken,
    },
    { $set: { lockedUntil } },
    { returnDocument: 'after' }
  )
    .select('_id lockedUntil')
    .lean();

  return Boolean(updated);
}

/**
 * Start a periodic lease heartbeat timer; invokes onOwnershipLost if lock CAS fails.
 */
export function startHeartbeat({
  jobId,
  workerId,
  lockToken,
  leaseMs,
  heartbeatMs,
  onOwnershipLost,
  nowFn = () => new Date(),
  logger,
}) {
  let stopped = false;
  let inFlight = false;

  const stop = () => {
    if (stopped) {
      return;
    }
    stopped = true;
    clearInterval(timerId);
  };

  const tick = async () => {
    if (stopped || inFlight) {
      return;
    }
    inFlight = true;
    try {
      const extended = await extendJobLease({
        jobId,
        workerId,
        lockToken,
        leaseMs,
        now: nowFn(),
      });

      if (!extended && !stopped) {
        stop();
        logger?.warn(
          {
            event: 'job.heartbeat_ownership_lost',
            jobId: String(jobId),
            workerId,
          },
          'job.heartbeat_ownership_lost'
        );
        onOwnershipLost?.();
      }
    } catch (error) {
      logger?.warn(
        {
          event: 'job.heartbeat_error',
          jobId: String(jobId),
          workerId,
          err: error,
        },
        'job.heartbeat_error'
      );
    } finally {
      inFlight = false;
    }
  };

  const timerId = setInterval(() => {
    void tick();
  }, heartbeatMs);

  return { stop, tick };
}
