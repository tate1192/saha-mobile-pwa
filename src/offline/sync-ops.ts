import { rawApi } from '@/src/api/raw';
import { cacheJob } from './cache';
import type { OutboxOperation } from './outbox';

export interface SyncApi {
  updateJobStatus: typeof rawApi.updateJobStatus;
  saveJobLocation: typeof rawApi.saveJobLocation;
}

export interface SyncDeps {
  api: SyncApi;
  cacheJob: typeof cacheJob;
  warn?: (message: string, error: unknown) => void;
}

const defaultDeps: SyncDeps = {
  api: rawApi,
  cacheJob,
  warn: (message, error) => console.warn(message, error),
};

/**
 * A server write that succeeded must not become a "failed" outbox operation
 * just because the local cache is full. Cache writes after success are
 * best-effort; React Query invalidation refreshes the screen.
 */
async function safeCache(
  task: () => Promise<void>,
  warn: SyncDeps['warn'],
): Promise<boolean> {
  try {
    await task();
    return true;
  } catch (error) {
    warn?.('[offline] cache write failed after sync', error);
    return false;
  }
}

export async function processOperation(
  operation: OutboxOperation,
  deps: SyncDeps = defaultDeps,
): Promise<void> {
  if (operation.type === 'job.status') {
    const job = await deps.api.updateJobStatus(operation.jobId, operation.action);
    await safeCache(() => deps.cacheJob(job), deps.warn);
    return;
  }

  if (operation.type === 'job.location') {
    const job = await deps.api.saveJobLocation(
      operation.jobId,
      operation.location,
    );
    await safeCache(() => deps.cacheJob(job), deps.warn);
  }
}
