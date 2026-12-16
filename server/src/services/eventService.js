import { Job } from '../models/Job.js';
import { JobEvent } from '../models/JobEvent.js';
import { AppError } from '../utils/AppError.js';

/**
 * Project a JobEvent document to a clean API DTO.
 * @param {import('mongoose').Document | Record<string, any>} event
 */
export function toJobEventDto(event) {
  return {
    id: event._id.toString(),
    jobId: event.jobId.toString(),
    userId: event.userId.toString(),
    eventType: event.eventType,
    message: event.message,
    attempt: event.attempt,
    generation: event.generation,
    metadata: event.metadata ?? {},
    createdAt: event.createdAt,
  };
}

/**
 * Record an execution event inside an optional Mongoose transaction session.
 */
export async function recordJobEvent(
  {
    jobId,
    userId,
    eventType,
    message,
    attempt = 0,
    generation = 0,
    metadata = {},
    createdAt,
  },
  { session } = {}
) {
  const safeMessage = String(message).slice(0, 240);
  const doc = {
    jobId,
    userId,
    eventType,
    message: safeMessage,
    attempt,
    generation,
    metadata,
    ...(createdAt ? { createdAt } : {}),
  };

  const [created] = await JobEvent.create(
    [doc],
    session ? { session } : undefined
  );
  return created;
}

/**
 * List chronological events for an owned job, sorted { createdAt: 1, _id: 1 }.
 */
export async function listJobEvents({ userId, jobId, page = 1, limit = 50 }) {
  const ownedJob = await Job.findOne({ _id: jobId, createdBy: userId })
    .select('_id')
    .lean();

  if (!ownedJob) {
    throw new AppError(404, 'JOB_NOT_FOUND', 'Job not found.');
  }

  const filter = { jobId, userId };
  const skip = (page - 1) * limit;

  const [events, total] = await Promise.all([
    JobEvent.find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    JobEvent.countDocuments(filter),
  ]);

  return {
    events: events.map(toJobEventDto),
    total,
  };
}
