import { describe, expect, it, vi } from 'vitest';

import type { Job } from '@/src/api/types';
import type { OutboxOperation } from './outbox';
import { reconcileAfterFailures, type ReconcileDeps } from './reconcile';

const job = {
  id: 101,
  status: 'planned',
  start_date: '2026-12-03T09:00:00.000Z',
  write_date: '2026-12-03T08:00:00.000Z',
} as unknown as Job;

function deps(overrides: Partial<ReconcileDeps> = {}): ReconcileDeps {
  return {
    getJob: vi.fn(async () => job),
    cacheJob: vi.fn(async () => undefined),
    getOperations: vi.fn(async () => [] as OutboxOperation[]),
    warn: vi.fn(),
    ...overrides,
  };
}

describe('reconcileAfterFailures', () => {
  it('restores the server job state when a queued status change is rejected', async () => {
    const cacheJob = vi.fn(async (_job: Job) => undefined);
    const failed: OutboxOperation = {
      id: 'done',
      type: 'job.status',
      jobId: 101,
      action: 'done',
      createdAt: '2026-12-03T10:00:00.000Z',
      failed: true,
    };

    await reconcileAfterFailures([failed], deps({ cacheJob }));

    expect(cacheJob).toHaveBeenCalledTimes(1);
    const restored = cacheJob.mock.calls[0][0] as unknown as Job;
    expect(restored.status).toBe('planned');
  });

  it('replays still-pending operations on top of the server record', async () => {
    const cacheJob = vi.fn(async (_job: Job) => undefined);
    const failed: OutboxOperation = {
      id: 'done',
      type: 'job.status',
      jobId: 101,
      action: 'done',
      createdAt: '2026-12-03T10:00:00.000Z',
      failed: true,
    };
    const pending: OutboxOperation = {
      id: 'start',
      type: 'job.status',
      jobId: 101,
      action: 'start',
      createdAt: '2026-12-03T10:01:00.000Z',
    };

    await reconcileAfterFailures(
      [failed],
      deps({ cacheJob, getOperations: async () => [failed, pending] }),
    );

    const restored = cacheJob.mock.calls[0][0] as unknown as Job;
    expect(restored.status).toBe('progress');
  });

  it('keeps the cache untouched when the server record cannot be fetched', async () => {
    const cacheJob = vi.fn(async () => undefined);
    const warn = vi.fn();
    const failed: OutboxOperation = {
      id: 'done',
      type: 'job.status',
      jobId: 101,
      action: 'done',
      createdAt: '2026-12-03T10:00:00.000Z',
      failed: true,
    };

    await reconcileAfterFailures(
      [failed],
      deps({
        cacheJob,
        warn,
        getJob: async () => {
          throw new Error('offline');
        },
      }),
    );

    expect(cacheJob).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it('ignores operations that carry no entity id', async () => {
    const getJob = vi.fn(async () => job);
    await reconcileAfterFailures([], deps({ getJob }));
    expect(getJob).not.toHaveBeenCalled();
  });
});
