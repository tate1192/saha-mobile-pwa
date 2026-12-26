import type { JobFilter } from './types';

export const qk = {
  jobs: (filter: JobFilter) => ['jobs', filter] as const,
  jobsAll: ['jobs'] as const,
  job: (id: number) => ['job', id] as const,
  bootstrap: ['bootstrap'] as const,
};
