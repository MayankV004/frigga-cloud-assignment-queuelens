import { listJobEvents } from '../services/eventService.js';
import {
  createJob,
  getJobById,
  listJobs,
  manualRetryJob,
} from '../services/jobService.js';

/**
 * Create HTTP handlers for /api/jobs endpoints.
 * @param {{ JOB_MAX_PAYLOAD_BYTES: number }} env
 */
export function createJobController(env) {
  return {
    async create(req, res) {
      const { job, replayed } = await createJob({
        userId: req.user.id,
        input: req.validated.body,
        maxPayloadBytes: env.JOB_MAX_PAYLOAD_BYTES,
      });

      res.status(replayed ? 200 : 201).json({
        data: { job },
        meta: { requestId: req.id },
      });
    },

    async list(req, res) {
      const filters = req.validated.query;
      const { jobs, total } = await listJobs({
        userId: req.user.id,
        filters,
      });

      res.status(200).json({
        data: { jobs },
        meta: {
          page: filters.page,
          limit: filters.limit,
          total,
          requestId: req.id,
        },
      });
    },

    async getById(req, res) {
      const job = await getJobById({
        userId: req.user.id,
        jobId: req.params.jobId,
      });

      res.status(200).json({
        data: { job },
        meta: { requestId: req.id },
      });
    },

    async listEvents(req, res) {
      const { page, limit } = req.validated.query;
      const { events, total } = await listJobEvents({
        userId: req.user.id,
        jobId: req.params.jobId,
        page,
        limit,
      });

      res.status(200).json({
        data: { events },
        meta: {
          page,
          limit,
          total,
          requestId: req.id,
        },
      });
    },

    async retry(req, res) {
      const job = await manualRetryJob({
        userId: req.user.id,
        jobId: req.params.jobId,
      });

      res.status(200).json({
        data: { job },
        meta: { requestId: req.id },
      });
    },
  };
}
