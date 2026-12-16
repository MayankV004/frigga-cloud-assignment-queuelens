import mongoose from 'mongoose';

export const JOB_STATUSES = ['queued', 'active', 'completed', 'dead'];
export const JOB_TYPES = ['SEND_EMAIL', 'GENERATE_REPORT', 'RESIZE_IMAGE'];

const integerValidator = (field) => ({
  validator: Number.isInteger,
  message: `${field} must be an integer`,
});

const jobSchema = new mongoose.Schema(
  {
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    type: {
      type: String,
      required: true,
      enum: JOB_TYPES,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: JOB_STATUSES,
      default: 'queued',
    },
    priority: {
      type: Number,
      required: true,
      default: 3,
      min: 1,
      max: 5,
      validate: integerValidator('priority'),
    },
    runAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    attemptsMade: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: integerValidator('attemptsMade'),
    },
    maxAttempts: {
      type: Number,
      required: true,
      default: 3,
      min: 1,
      max: 5,
      validate: integerValidator('maxAttempts'),
    },
    backoffMs: {
      type: Number,
      required: true,
      default: 2000,
      min: 100,
      max: 60000,
      validate: integerValidator('backoffMs'),
    },
    retryGeneration: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: integerValidator('retryGeneration'),
    },
    idempotencyKey: {
      type: String,
      trim: true,
      minlength: 1,
      maxlength: 128,
    },
    requestFingerprint: {
      type: String,
      immutable: true,
      select: false,
    },
    lockedBy: {
      type: String,
    },
    lockToken: {
      type: String,
      select: false,
    },
    lockedUntil: {
      type: Date,
    },
    lastError: {
      type: String,
      maxlength: 2000,
    },
    result: {
      type: mongoose.Schema.Types.Mixed,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
    deadAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: 'jobs',
  }
);

jobSchema.index({ createdBy: 1, createdAt: -1 });
jobSchema.index({ createdBy: 1, status: 1, createdAt: -1 });
jobSchema.index({ status: 1, priority: -1, createdAt: 1, runAt: 1 });
jobSchema.index({ status: 1, lockedUntil: 1 });
jobSchema.index(
  { createdBy: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);
jobSchema.index(
  { completedAt: 1 },
  { partialFilterExpression: { status: 'completed' } }
);
jobSchema.index(
  { deadAt: 1, updatedAt: 1 },
  { partialFilterExpression: { status: 'dead' } }
);
jobSchema.index(
  { createdAt: 1 },
  { partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

/**
 * Project a Job document to a safe API DTO, stripping lockToken and requestFingerprint.
 * @param {import('mongoose').Document | Record<string, any>} job
 */
export function toJobDto(job) {
  return {
    id: job._id.toString(),
    createdBy: job.createdBy.toString(),
    name: job.name,
    type: job.type,
    payload: job.payload,
    status: job.status,
    priority: job.priority,
    runAt: job.runAt,
    attemptsMade: job.attemptsMade,
    maxAttempts: job.maxAttempts,
    backoffMs: job.backoffMs,
    retryGeneration: job.retryGeneration,
    idempotencyKey: job.idempotencyKey ?? null,
    lockedBy: job.lockedBy ?? null,
    lockedUntil: job.lockedUntil ?? null,
    lastError: job.lastError ?? null,
    result: job.result ?? null,
    startedAt: job.startedAt ?? null,
    completedAt: job.completedAt ?? null,
    deadAt: job.deadAt ?? null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

export const Job = mongoose.models.Job || mongoose.model('Job', jobSchema);
