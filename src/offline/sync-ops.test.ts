import { describe, expect, it, vi } from 'vitest';

import type { OutboxOperation } from './outbox';
import { processOperation, type SyncApi, type SyncDeps } from './sync-ops';

function makeDeps(overrides: Partial<SyncDeps> = {}): SyncDeps {
  return {
    api: {
      updateJobStatus: vi.fn(),
      saveJobLocation: vi.fn(),
    } as unknown as SyncApi,
    cacheJob: vi.fn(async () => undefined),
    warn: vi.fn(),
    ...overrides,
  };
}

describe('sync operations', () => {
  it('swallows cache errors after a successful job status update', async () => {
    const deps = makeDeps({
      cacheJob: vi.fn(async () => {
        throw new Error('quota');
      }),
    });
    (
      deps.api.updateJobStatus as unknown as {
        mockResolvedValue: (value: unknown) => void;
      }
    ).mockResolvedValue({ id: 101, status: 'progress' });

    await expect(
      processOperation(
        {
          id: 'job-1',
          type: 'job.status',
          jobId: 101,
          action: 'start',
          createdAt: new Date().toISOString(),
        },
        deps,
      ),
    ).resolves.toBeUndefined();
    expect(deps.warn).toHaveBeenCalled();
  });

  it('replays a queued job location and caches the server job', async () => {
    const location = {
      lat: 41.0082,
      lng: 28.9784,
      captured_at: '2026-12-03T10:00:00.000Z',
    };
    const updated = { id: 101, location };
    const deps = makeDeps();
    (
      deps.api.saveJobLocation as unknown as {
        mockResolvedValue: (value: unknown) => void;
      }
    ).mockResolvedValue(updated);
    const operation: OutboxOperation = {
      id: 'loc-1',
      type: 'job.location',
      jobId: 101,
      location,
      createdAt: '2026-12-03T10:00:00.000Z',
    };

    await processOperation(operation, deps);

    expect(deps.api.saveJobLocation).toHaveBeenCalledWith(101, location);
    expect(deps.cacheJob).toHaveBeenCalledWith(updated);
  });

  it('still propagates server errors so the outbox can retry or fail them', async () => {
    const deps = makeDeps();
    (
      deps.api.updateJobStatus as unknown as {
        mockRejectedValue: (error: Error) => void;
      }
    ).mockRejectedValue(new Error('Sunucu reddetti.'));

    await expect(
      processOperation(
        {
          id: 'job-1',
          type: 'job.status',
          jobId: 101,
          action: 'start',
          createdAt: new Date().toISOString(),
        },
        deps,
      ),
    ).rejects.toThrow(/Sunucu reddetti/);
  });
});
