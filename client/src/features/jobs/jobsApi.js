import { apiRequest } from '../../lib/apiClient.js';

export async function fetchJobs(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.type) params.set('type', filters.type);
  if (filters.priority) params.set('priority', String(filters.priority));
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  if (filters.sort) params.set('sort', filters.sort);

  const qs = params.toString();
  const res = await apiRequest(`/jobs${qs ? `?${qs}` : ''}`);
  return {
    jobs: res.data.jobs,
    meta: res.meta,
  };
}

export async function fetchJobById(jobId) {
  const res = await apiRequest(`/jobs/${jobId}`);
  return res.data.job;
}

export async function fetchJobEvents(jobId, { page = 1, limit = 50 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  const res = await apiRequest(`/jobs/${jobId}/events?${params.toString()}`);
  return {
    events: res.data.events,
    meta: res.meta,
  };
}

export async function createJob(payload) {
  const res = await apiRequest('/jobs', {
    method: 'POST',
    body: payload,
  });
  return res.data.job;
}

export async function retryDeadJob(jobId) {
  const res = await apiRequest(`/jobs/${jobId}/retry`, {
    method: 'POST',
    body: {},
  });
  return res.data.job;
}
