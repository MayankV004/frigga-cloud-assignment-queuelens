import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Job } from '../../src/models/Job.js';
import { JobEvent } from '../../src/models/JobEvent.js';
import { User, toUserDto } from '../../src/models/User.js';
import { registerSchema } from '../../src/schemas/authSchemas.js';

describe('Models and authSchemas', () => {
  it('validates User normalization and safe DTO projection', async () => {
    const user = new User({
      name: '  Alice Example  ',
      email: 'ALICE@Example.TEST',
      passwordHash: '$2b$10$examplehashvalue',
      authVersion: 2,
    });

    await expect(user.validate()).resolves.toBeUndefined();
    expect(user.name).toBe('Alice Example');
    expect(user.email).toBe('alice@example.test');

    const dto = toUserDto(user);
    expect(dto).toEqual({
      id: user._id.toString(),
      name: 'Alice Example',
      email: 'alice@example.test',
      createdAt: undefined,
    });
    expect(dto.passwordHash).toBeUndefined();
    expect(dto.authVersion).toBeUndefined();
  });

  it('enforces Job enums and integer bounds', async () => {
    const validJob = new Job({
      createdBy: new mongoose.Types.ObjectId(),
      name: 'Send welcome email',
      type: 'SEND_EMAIL',
      payload: { to: 'user@example.test', subject: 'Hi', bodyPreview: 'Hello' },
    });
    await expect(validJob.validate()).resolves.toBeUndefined();
    expect(validJob.status).toBe('queued');

    const badStatus = new Job({
      createdBy: new mongoose.Types.ObjectId(),
      name: 'Bad status',
      type: 'SEND_EMAIL',
      payload: {},
      status: 'running',
    });
    await expect(badStatus.validate()).rejects.toThrow();

    const badPriority = new Job({
      createdBy: new mongoose.Types.ObjectId(),
      name: 'Bad priority',
      type: 'GENERATE_REPORT',
      payload: {},
      priority: 2.5,
    });
    await expect(badPriority.validate()).rejects.toThrow();
  });

  it('enforces JobEvent eventType enum', async () => {
    const validEvent = new JobEvent({
      jobId: new mongoose.Types.ObjectId(),
      userId: new mongoose.Types.ObjectId(),
      eventType: 'JOB_CREATED',
      message: 'Job submitted',
    });
    await expect(validEvent.validate()).resolves.toBeUndefined();

    const badEvent = new JobEvent({
      jobId: new mongoose.Types.ObjectId(),
      userId: new mongoose.Types.ObjectId(),
      eventType: 'UNKNOWN_EVENT',
      message: 'Nope',
    });
    await expect(badEvent.validate()).rejects.toThrow();
  });

  it('enforces password 10-72 chars and >= 2 character classes in registerSchema', () => {
    expect(
      registerSchema.safeParse({
        name: 'Valid User',
        email: 'valid@example.test',
        password: 'ValidPass1!',
      }).success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        name: 'Short Pass',
        email: 'short@example.test',
        password: 'Short1!',
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: 'Single Class',
        email: 'single@example.test',
        password: 'onlylowercasechars',
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: 'Too Long',
        email: 'long@example.test',
        password: `${'A'.repeat(40)}${'1'.repeat(33)}`,
      }).success
    ).toBe(false);
  });
});
