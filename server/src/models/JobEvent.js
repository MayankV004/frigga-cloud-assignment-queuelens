import mongoose from 'mongoose';

export const JOB_EVENT_TYPES = [
  'JOB_CREATED',
  'JOB_CLAIMED',
  'JOB_COMPLETED',
  'JOB_FAILED',
  'RETRY_SCHEDULED',
  'JOB_MOVED_TO_DLQ',
  'LEASE_EXPIRED',
  'MANUAL_RETRY',
];

const integerValidator = (field) => ({
  validator: Number.isInteger,
  message: `${field} must be an integer`,
});

const jobEventSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: JOB_EVENT_TYPES,
    },
    message: {
      type: String,
      required: true,
      maxlength: 240,
    },
    attempt: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: integerValidator('attempt'),
    },
    generation: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: integerValidator('generation'),
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    createdAt: {
      type: Date,
      required: true,
      default: () => new Date(),
      immutable: true,
    },
  },
  {
    timestamps: false,
    collection: 'jobEvents',
  }
);

jobEventSchema.index({ jobId: 1, createdAt: 1, _id: 1 });
jobEventSchema.index({ userId: 1, createdAt: -1 });

export const JobEvent =
  mongoose.models.JobEvent || mongoose.model('JobEvent', jobEventSchema);
