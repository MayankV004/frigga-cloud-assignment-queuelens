import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { Job } from '../src/models/Job.js';
import { JobEvent } from '../src/models/JobEvent.js';
import { User } from '../src/models/User.js';

const email = (process.argv[2] || '').trim().toLowerCase();
const mongoUri = process.env.MONGODB_E2E_URI || process.env.MONGODB_URI || '';

if (!email || !email.startsWith('e2e-')) {
  throw new Error(`Refusing cleanup for non-E2E email: "${email}"`);
}

const dbName = mongoUri.split('/').pop()?.split('?')[0] || '';
if (!dbName || (!dbName.includes('e2e') && !dbName.includes('test'))) {
  throw new Error(`Refusing E2E cleanup against non-test DB: "${dbName}"`);
}

await connectDatabase(mongoUri);
try {
  const user = await User.findOne({ email }).select('_id').lean();
  if (user) {
    await Promise.all([
      JobEvent.deleteMany({ userId: user._id }),
      Job.deleteMany({ createdBy: user._id }),
    ]);
    await User.deleteOne({ _id: user._id });
  }
} finally {
  await disconnectDatabase();
}
