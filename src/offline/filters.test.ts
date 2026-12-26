import { describe, expect, it } from 'vitest';

import type { Job } from '@/src/api/types';
import { jobMatchesFilter } from './filters';

const today = new Date();
const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

const job = {
  id: 1,
  status: 'planned',
  start_date: today.toISOString(),
} as unknown as Job;

const doneJob = {
  ...job,
  status: 'done',
} as unknown as Job;

describe('offline list filters', () => {
  it('keeps today jobs and removes finished upcoming jobs', () => {
    expect(jobMatchesFilter(job, 'today')).toBe(true);
    expect(jobMatchesFilter(job, 'upcoming', today)).toBe(false);
    expect(
      jobMatchesFilter({ ...job, start_date: tomorrow.toISOString() }, 'upcoming', today),
    ).toBe(true);
    expect(jobMatchesFilter(doneJob, 'upcoming', today)).toBe(false);
  });
});
