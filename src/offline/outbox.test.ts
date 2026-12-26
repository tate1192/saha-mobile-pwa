import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/src/storage/local', () => {
  const store = new Map<string, string>();
  return {
    getLocal: async (key: string) => store.get(key) ?? null,
    setLocal: async (key: string, value: string) => {
      store.set(key, value);
    },
    removeLocal: async (key: string) => {
      store.delete(key);
    },
  };
});

vi.mock('./keys', () => ({
  outboxKey: () => 'test.outbox',
}));

vi.mock('./scope', () => ({
  getOfflineScope: () => ({ tenant: 'test', user: 1 }),
  scopePrefix: () => 'test.',
}));

import {
  clearFailedOperations,
  clearOutbox,
  createOperationId,
  enqueueOperation,
  getOutbox,
  markOperationFailed,
  removeOperation,
  retryFailedOperations,
} from './outbox';

function jobOperation(id: string, jobId: number) {
  return {
    id,
    type: 'job.status' as const,
    jobId,
    action: 'start' as const,
    createdAt: new Date().toISOString(),
  };
}

describe('offline outbox', () => {
  beforeEach(async () => {
    await clearOutbox();
  });

  it('serializes concurrent enqueues and preserves order', async () => {
    await Promise.all([
      enqueueOperation(jobOperation(createOperationId(), 101)),
      enqueueOperation(jobOperation(createOperationId(), 102)),
    ]);

    const operations = await getOutbox();
    expect(operations).toHaveLength(2);
    expect(
      operations.map((operation) =>
        operation.type === 'job.status' ? operation.jobId : 0,
      ),
    ).toEqual([101, 102]);
  });

  it('removes only the requested operation', async () => {
    await enqueueOperation(jobOperation('first', 101));
    await enqueueOperation(jobOperation('second', 102));
    await removeOperation('first');

    const operations = await getOutbox();
    expect(operations.map((operation) => operation.id)).toEqual(['second']);
  });

  it('marks failed operations and can retry or clear them', async () => {
    await enqueueOperation(jobOperation('first', 101));
    await markOperationFailed('first', 'invalid transition');

    const [failed] = await getOutbox();
    expect(failed.failed).toBe(true);
    expect(failed.lastError).toBe('invalid transition');

    await retryFailedOperations();
    expect((await getOutbox())[0].failed).toBe(false);

    await markOperationFailed('first', 'still invalid');
    await clearFailedOperations();
    expect(await getOutbox()).toHaveLength(0);
  });
});