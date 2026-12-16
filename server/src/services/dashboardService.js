import mongoose from 'mongoose';
import { Job } from '../models/Job.js';

/**
 * Aggregate per-user job counts and compute terminal successRate.
 * @param {string} userId
 */
export async function getDashboardStats(userId) {
  const rows = await Job.aggregate([
    { $match: { createdBy: new mongoose.Types.ObjectId(userId) } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const counts = {
    queued: 0,
    active: 0,
    completed: 0,
    dead: 0,
  };

  for (const row of rows) {
    if (Object.hasOwn(counts, row._id)) {
      counts[row._id] = row.count;
    }
  }

  const totalJobs =
    counts.queued + counts.active + counts.completed + counts.dead;
  const terminalCount = counts.completed + counts.dead;
  const successRate =
    terminalCount === 0
      ? null
      : Math.round((counts.completed / terminalCount) * 1000) / 10;

  return {
    totalJobs,
    ...counts,
    successRate,
  };
}
