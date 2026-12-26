import type { JobFilter } from '@/src/api/types';
import { scopePrefix } from './scope';

export const JOB_FILTERS: JobFilter[] = ['today', 'upcoming', 'all'];

export const cacheKeys = {
  jobs: (filter: JobFilter) => `${scopePrefix()}cache.jobs.${filter}`,
  job: (id: number) => `${scopePrefix()}cache.job.${id}`,
};

export function outboxKey(): string {
  return `${scopePrefix()}outbox.v1`;
}
