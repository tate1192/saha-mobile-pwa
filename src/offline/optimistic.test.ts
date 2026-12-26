import { describe, expect, it } from 'vitest';

import type { GeoPoint, Job } from '@/src/api/types';
import { applyJobAction, applyJobLocation } from './optimistic';

const job = {
  id: 101,
  status: 'planned',
  start_date: '2026-12-03T09:00:00.000Z',
  end_date: undefined,
  write_date: '2026-12-03T08:00:00.000Z',
} as unknown as Job;

const now = new Date('2026-12-03T10:00:00.000Z');

describe('offline optimistic updates', () => {
  it('applies a job start action', () => {
    const updated = applyJobAction(job, 'start', now);
    expect(updated.status).toBe('progress');
    expect(updated.write_date).toBe(now.toISOString());
  });

  it('applies a job done action and stamps the end date', () => {
    const updated = applyJobAction({ ...job, status: 'progress' }, 'done', now);
    expect(updated.status).toBe('done');
    expect(updated.end_date).toBe(now.toISOString());
  });

  it('applies a job cancel action', () => {
    const updated = applyJobAction(job, 'cancel', now);
    expect(updated.status).toBe('cancel');
  });

  it('applies a captured job location', () => {
    const location: GeoPoint = {
      lat: 41.0082,
      lng: 28.9784,
      accuracy: 8,
      captured_at: now.toISOString(),
    };

    const updated = applyJobLocation(job, location, now);
    expect(updated.location).toEqual(location);
    expect(updated.write_date).toBe(now.toISOString());
  });
});
