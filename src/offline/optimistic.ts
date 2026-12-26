import type { GeoPoint, Job } from '@/src/api/types';
import type { JobAction } from './outbox';

export function applyJobAction(
  job: Job,
  action: JobAction,
  now = new Date(),
): Job {
  return {
    ...job,
    status: action === 'start' ? 'progress' : action === 'done' ? 'done' : 'cancel',
    end_date: action === 'done' ? now.toISOString() : job.end_date,
    write_date: now.toISOString(),
  };
}

export function applyJobLocation(
  job: Job,
  location: GeoPoint,
  now = new Date(),
): Job {
  return {
    ...job,
    location,
    write_date: now.toISOString(),
  };
}
