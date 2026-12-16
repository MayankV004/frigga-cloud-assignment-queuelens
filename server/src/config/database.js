import mongoose from 'mongoose';
import '../models/User.js';
import '../models/Job.js';
import '../models/JobEvent.js';

let indexesReady = false;

/**
 * Connect to MongoDB, verify replica-set support for transactions, and sync indexes.
 * @param {string} uri
 * @param {{ logger?: { info: Function, error: Function } }} [options]
 */
export async function connectDatabase(uri, { logger } = {}) {
  indexesReady = false;
  await mongoose.connect(uri, { autoIndex: false });

  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!hello.setName) {
      throw new Error(
        'MongoDB replica set (rs0) is required for multi-document transactions.'
      );
    }

    const models = Object.values(mongoose.models);
    await Promise.all(models.map((model) => model.syncIndexes()));
    indexesReady = true;

    logger?.info(
      { replicaSet: hello.setName, modelCount: models.length },
      'database.connected'
    );
  } catch (error) {
    indexesReady = false;
    await mongoose.disconnect().catch(() => {});
    throw error;
  }
}

/**
 * Disconnect Mongoose cleanly and reset readiness state.
 */
export async function disconnectDatabase() {
  indexesReady = false;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Verify active database connection, ping, and index initialization.
 */
export async function isDatabaseReady() {
  if (mongoose.connection.readyState !== 1 || !indexesReady) {
    return false;
  }
  try {
    await mongoose.connection.db.admin().ping();
    return true;
  } catch {
    return false;
  }
}

export function getIndexesReady() {
  return indexesReady;
}
