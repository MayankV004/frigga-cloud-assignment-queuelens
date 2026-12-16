import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Job } from '../src/models/Job.js';
import { JobEvent } from '../src/models/JobEvent.js';
import { User } from '../src/models/User.js';

const email = (process.argv[2] || '').trim().toLowerCase();
const mongoUri = process.env.MONGODB_E2E_URI || process.env.MONGODB_URI || '';

if (!email || !email.startsWith('e2e-')) {
  throw new Error(`Refusing E2E retention seed for non-E2E email: "${email}"`);
}

const dbName = mongoUri.split('/').pop()?.split('?')[0] || '';
if (!dbName || (!dbName.includes('e2e') && !dbName.includes('test'))) {
  throw new Error(`Refusing E2E retention seed against non-test DB: "${dbName}"`);
}

await connectDatabase(mongoUri);
try {
  const user = await User.findOne({ email }).select('_id').lean();
  if (!user) {
    throw new Error(`E2E user not found: ${email}`);
  }

  const now = new Date();
  const [agedCompleted, futureQueued] = await Job.create([
    {
      createdBy: user._id,
      name: 'Aged Retention Report',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Expired 35d Report' },
      status: 'completed',
      completedAt: new Date(now.getTime() - 35 * 86_400_000),
      runAt: new Date(now.getTime() - 35 * 86_400_000),
    },
    {
      createdBy: user._id,
      name: 'Retained Queued Report',
      type: 'GENERATE_REPORT',
      payload: { reportName: 'Future Queued Report' },
      status: 'queued',
      runAt: new Date(now.getTime() + 3_600_000),
    },
  ]);

  await JobEvent.insertMany([
    {
      jobId: agedCompleted._id,
      userId: user._id,
      eventType: 'JOB_COMPLETED',
      message: 'Aged report completed 35 days ago',
    },
    {
      jobId: futureQueued._id,
      userId: user._id,
      eventType: 'JOB_CREATED',
      message: 'Future job queued',
    },
  ]);
} finally {
  await disconnectDatabase();
}
