import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { getEnv } from '../src/config/env.js';
import { Job } from '../src/models/Job.js';
import { JobEvent } from '../src/models/JobEvent.js';
import { User } from '../src/models/User.js';
import { logger } from '../src/utils/logger.js';

function parseArgs(argv) {
  const resetDemo = argv.includes('--reset-demo');
  const countArg = argv.find((arg) => arg.startsWith('--count='));
  const count = countArg ? Number(countArg.split('=')[1]) : 8;

  if (!Number.isInteger(count) || count < 1 || count > 5000) {
    throw new Error('--count must be an integer between 1 and 5000.');
  }

  return { resetDemo, count };
}

function assertSafeTargetDatabase(env) {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seedDemo.js when NODE_ENV=production.');
  }
  const dbSegment = env.MONGODB_URI.split('/').pop()?.split('?')[0] || '';
  if (!dbSegment || dbSegment.toLowerCase().includes('prod')) {
    throw new Error(
      `Refusing to run seedDemo.js against unsafe database target: "${dbSegment}".`
    );
  }
}

function buildCuratedFixtures(userId, now) {
  return [
    {
      createdBy: userId,
      name: 'Weekly executive report',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Weekly Ops Summary', durationMs: 250 },
      status: 'completed',
      priority: 4,
      attemptsMade: 1,
      maxAttempts: 3,
      result: {
        simulated: true,
        reportId: 'rpt_demo_001',
        rowsGenerated: 142,
        format: 'json',
      },
      startedAt: new Date(now.getTime() - 180_000),
      completedAt: new Date(now.getTime() - 179_500),
      runAt: new Date(now.getTime() - 185_000),
    },
    {
      createdBy: userId,
      name: 'Welcome onboarding email',
      type: 'SEND_EMAIL',
      payload: {
        to: 'developer@example.test',
        subject: 'Welcome to QueueLens',
        bodyPreview: 'Your demo queue workspace is ready.',
        durationMs: 200,
      },
      status: 'completed',
      priority: 3,
      attemptsMade: 1,
      maxAttempts: 3,
      result: {
        simulated: true,
        deliveryStatus: 'simulated_sent',
        recipientDomain: 'example.test',
        subjectLength: 20,
      },
      startedAt: new Date(now.getTime() - 120_000),
      completedAt: new Date(now.getTime() - 119_700),
      runAt: new Date(now.getTime() - 125_000),
    },
    {
      createdBy: userId,
      name: 'Hero banner resize (exhausted)',
      type: 'RESIZE_IMAGE',
      payload: {
        fileName: 'hero-banner.png',
        width: 1920,
        height: 1080,
        durationMs: 100,
        failUntilAttempt: 5,
      },
      status: 'dead',
      priority: 3,
      attemptsMade: 3,
      maxAttempts: 3,
      lastError: 'Simulated failure on attempt 3.',
      startedAt: new Date(now.getTime() - 90_000),
      deadAt: new Date(now.getTime() - 80_000),
      runAt: new Date(now.getTime() - 80_000),
    },
    {
      createdBy: userId,
      name: 'Monthly audit export (exhausted)',
      type: 'GENERATE_REPORT',
      payload: {
        reportName: 'Monthly Audit',
        durationMs: 100,
        failUntilAttempt: 5,
      },
      status: 'dead',
      priority: 2,
      attemptsMade: 2,
      maxAttempts: 2,
      lastError: 'Simulated failure on attempt 2.',
      startedAt: new Date(now.getTime() - 60_000),
      deadAt: new Date(now.getTime() - 55_000),
      runAt: new Date(now.getTime() - 55_000),
    },
    {
      createdBy: userId,
      name: 'Queued invoice email',
      type: 'SEND_EMAIL',
      payload: {
        to: 'billing@example.test',
        subject: 'Simulated invoice',
        bodyPreview: 'Invoice summary preview.',
        durationMs: 300,
      },
      status: 'queued',
      priority: 5,
      attemptsMade: 0,
      maxAttempts: 3,
      runAt: new Date(now.getTime() + 600_000),
    },
    {
      createdBy: userId,
      name: 'Scheduled thumbnail batch',
      type: 'RESIZE_IMAGE',
      payload: {
        fileName: 'thumb.webp',
        width: 320,
        height: 320,
        durationMs: 200,
      },
      status: 'queued',
      priority: 2,
      attemptsMade: 0,
      maxAttempts: 3,
      runAt: new Date(now.getTime() + 900_000),
    },
    {
      createdBy: userId,
      name: 'Transient retry demo report',
      type: 'GENERATE_REPORT',
      payload: {
        reportName: 'Retry Demo',
        durationMs: 250,
        failUntilAttempt: 1,
      },
      status: 'completed',
      priority: 4,
      attemptsMade: 2,
      maxAttempts: 3,
      result: {
        simulated: true,
        reportId: 'rpt_demo_007',
        rowsGenerated: 142,
        format: 'json',
      },
      startedAt: new Date(now.getTime() - 45_000),
      completedAt: new Date(now.getTime() - 40_000),
      runAt: new Date(now.getTime() - 48_000),
    },
    {
      createdBy: userId,
      name: 'Low-priority archive digest',
      type: 'SEND_EMAIL',
      payload: {
        to: 'archive@example.test',
        subject: 'Daily digest',
        bodyPreview: 'Digest preview text.',
        durationMs: 150,
      },
      status: 'queued',
      priority: 1,
      attemptsMade: 0,
      maxAttempts: 3,
      runAt: new Date(now.getTime() + 1_200_000),
    },
  ];
}

async function runSeed() {
  const { resetDemo, count } = parseArgs(process.argv.slice(2));
  const env = getEnv();
  assertSafeTargetDatabase(env);

  const demoEmail = (
    process.env.SEED_DEMO_EMAIL || 'demo@example.test'
  ).toLowerCase();
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'DemoPass!234';

  await connectDatabase(env.MONGODB_URI, { logger });

  try {
    let user = await User.findOne({ email: demoEmail });
    if (!user) {
      const passwordHash = await bcrypt.hash(demoPassword, 10);
      user = await User.create({
        name: 'QueueLens Demo',
        email: demoEmail,
        passwordHash,
        authVersion: 0,
      });
    }

    const existingCount = await Job.countDocuments({ createdBy: user._id });
    if (existingCount > 0 && !resetDemo) {
      logger.info(
        { email: demoEmail, existingCount },
        'seed.already_seeded_pass_reset_flag'
      );
      return;
    }

    if (resetDemo && existingCount > 0) {
      await Promise.all([
        JobEvent.deleteMany({ userId: user._id }),
        Job.deleteMany({ createdBy: user._id }),
      ]);
    }

    const now = new Date();
    const curated = buildCuratedFixtures(user._id, now);
    const docs = [];

    for (let i = 0; i < count; i += 1) {
      if (i < curated.length) {
        docs.push(curated[i]);
      } else {
        docs.push({
          createdBy: user._id,
          name: `Synthetic demo job #${i + 1}`,
          type: 'GENERATE_REPORT',
          payload: { reportName: `Batch Report ${i + 1}`, durationMs: 50 },
          status: i % 5 === 0 ? 'dead' : i % 2 === 0 ? 'completed' : 'queued',
          priority: (i % 5) + 1,
          attemptsMade: i % 5 === 0 ? 3 : i % 2 === 0 ? 1 : 0,
          maxAttempts: 3,
          runAt: new Date(now.getTime() + (i % 2 === 0 ? -1000 : 600_000)),
          ...(i % 2 === 0
            ? {
                completedAt: now,
                result: {
                  simulated: true,
                  reportId: `rpt_syn_${i + 1}`,
                  rowsGenerated: 142,
                  format: 'json',
                },
              }
            : {}),
          ...(i % 5 === 0
            ? { lastError: 'Simulated failure on attempt 3.', deadAt: now }
            : {}),
        });
      }
    }

    const insertedJobs = await Job.insertMany(docs);
    const events = [];

    for (const job of insertedJobs) {
      events.push({
        jobId: job._id,
        userId: user._id,
        eventType: 'JOB_CREATED',
        message: `Job "${job.name}" queued`,
        attempt: 0,
        generation: 0,
        metadata: { type: job.type, priority: job.priority },
        createdAt: job.createdAt,
      });

      if (job.status === 'completed') {
        events.push({
          jobId: job._id,
          userId: user._id,
          eventType: 'JOB_COMPLETED',
          message: `Completed on attempt ${job.attemptsMade}`,
          attempt: job.attemptsMade,
          generation: 0,
          metadata: { seeded: true },
          createdAt: job.completedAt || job.createdAt,
        });
      } else if (job.status === 'dead') {
        events.push({
          jobId: job._id,
          userId: user._id,
          eventType: 'JOB_FAILED',
          message: `Attempt ${job.attemptsMade} failed: ${job.lastError}`,
          attempt: job.attemptsMade,
          generation: 0,
          metadata: { seeded: true },
          createdAt: job.createdAt,
        });
        events.push({
          jobId: job._id,
          userId: user._id,
          eventType: 'JOB_MOVED_TO_DLQ',
          message: `Moved to Dead Letter Queue after ${job.attemptsMade} attempt(s)`,
          attempt: job.attemptsMade,
          generation: 0,
          metadata: { seeded: true },
          createdAt: new Date(job.createdAt.getTime() + 1),
        });
      }
    }

    if (events.length > 0) {
      await JobEvent.insertMany(events);
    }

    logger.info(
      {
        email: demoEmail,
        jobsInserted: insertedJobs.length,
        eventsInserted: events.length,
      },
      'seed.completed'
    );
  } finally {
    await disconnectDatabase();
  }
}

runSeed()
  .then(() => process.exit(0))
  .catch((error) => {
    logger.error({ err: error }, 'seed.failed');
    process.exit(1);
  });
