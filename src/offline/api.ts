import type { GeoPoint, Job, JobFilter } from '@/src/api/types';
import { rawApi } from '@/src/api/raw';
import {
  cacheJob,
  cacheJobDetail,
  readCache,
  writeCache,
} from '@/src/offline/cache';
import { cacheKeys } from '@/src/offline/keys';
import { isNetworkError, storageFullError } from './errors';
import { isOnline } from '@/src/offline/network';
import {
  createOperationId,
  enqueueOperation,
  removeOperation,
  type JobAction,
  type OutboxOperation,
} from '@/src/offline/outbox';
import { applyJobAction, applyJobLocation } from '@/src/offline/optimistic';

function offlineCacheError(): Error {
  return new Error('Çevrimdışısınız ve bu kayıt önbellekte yok.');
}

async function cachedJobs(filter: JobFilter): Promise<Job[] | null> {
  return readCache<Job[]>(cacheKeys.jobs(filter));
}

async function cachedJob(id: number): Promise<Job | null> {
  return readCache<Job>(cacheKeys.job(id));
}

async function queueJobStatus(id: number, action: JobAction): Promise<Job> {
  const job = await cachedJob(id);
  if (!job) throw offlineCacheError();

  const operation: OutboxOperation = {
    id: createOperationId(),
    type: 'job.status',
    jobId: id,
    action,
    createdAt: new Date().toISOString(),
  };

  await enqueueOperation(operation);
  try {
    const updated = applyJobAction(job, action);
    await cacheJob(updated);
    return updated;
  } catch (error) {
    await removeOperation(operation.id).catch(() => undefined);
    throw storageFullError(error) ?? error;
  }
}

async function queueJobLocation(id: number, location: GeoPoint): Promise<Job> {
  const job = await cachedJob(id);
  if (!job) throw offlineCacheError();

  const operation: OutboxOperation = {
    id: createOperationId(),
    type: 'job.location',
    jobId: id,
    location,
    createdAt: new Date().toISOString(),
  };

  await enqueueOperation(operation);
  try {
    const updated = applyJobLocation(job, location);
    await cacheJob(updated);
    return updated;
  } catch (error) {
    await removeOperation(operation.id).catch(() => undefined);
    throw storageFullError(error) ?? error;
  }
}

export const offlineApi = {
  ...rawApi,

  async listJobs(filter: JobFilter): Promise<Job[]> {
    if (!(await isOnline())) {
      const cached = await cachedJobs(filter);
      if (cached) return cached;
      throw offlineCacheError();
    }

    try {
      const jobs = await rawApi.listJobs(filter);
      await writeCache(cacheKeys.jobs(filter), jobs);
      await Promise.all(jobs.map((job) => cacheJobDetail(job)));
      return jobs;
    } catch (error) {
      const cached = await cachedJobs(filter);
      if (cached) return cached;
      throw error;
    }
  },

  async getJob(id: number): Promise<Job> {
    if (!(await isOnline())) {
      const cached = await cachedJob(id);
      if (cached) return cached;
      throw offlineCacheError();
    }

    try {
      const job = await rawApi.getJob(id);
      await cacheJob(job);
      return job;
    } catch (error) {
      const cached = await cachedJob(id);
      if (cached) return cached;
      throw error;
    }
  },

  async updateJobStatus(id: number, action: JobAction): Promise<Job> {
    if (!(await isOnline())) return queueJobStatus(id, action);

    try {
      const job = await rawApi.updateJobStatus(id, action);
      await cacheJob(job);
      return job;
    } catch (error) {
      if (isNetworkError(error)) return queueJobStatus(id, action);
      throw error;
    }
  },

  async saveJobLocation(id: number, location: GeoPoint): Promise<Job> {
    if (!(await isOnline())) return queueJobLocation(id, location);

    try {
      const job = await rawApi.saveJobLocation(id, location);
      await cacheJob(job);
      return job;
    } catch (error) {
      if (isNetworkError(error)) return queueJobLocation(id, location);
      throw error;
    }
  },
};
