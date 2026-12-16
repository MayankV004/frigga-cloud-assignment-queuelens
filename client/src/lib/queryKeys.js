export const queryKeys = {
  auth: {
    me: ['auth', 'me'],
  },
  dashboard: {
    stats: ['dashboard', 'stats'],
  },
  jobs: {
    all: ['jobs'],
    list: (filters) => ['jobs', 'list', filters],
    detail: (jobId) => ['jobs', 'detail', jobId],
    events: (jobId) => ['jobs', 'events', jobId],
  },
};
